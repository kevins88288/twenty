#!/usr/bin/env node

// Cleanup demo data and import all remaining VC investors
import { readFileSync } from 'fs';
import { join } from 'path';
import { homedir } from 'os';

const API = 'http://localhost:3002/graphql';
const TOKEN = process.env.TWENTY_API_TOKEN;
const INVESTOR_DIR = join(homedir(), 'workspace/openclaw/11-investors');

if (!TOKEN) { console.error('TWENTY_API_TOKEN required'); process.exit(1); }

async function gql(query) {
  const r = await fetch(API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${TOKEN}` },
    body: JSON.stringify({ query }),
  });
  const json = await r.json();
  if (json.errors) throw new Error(json.errors.map(e => e.message).join('; '));
  return json.data;
}

// ---------------------------------------------------------------------------
// STEP 1: Delete demo data
// ---------------------------------------------------------------------------

const DEMO_ENGAGEMENT_IDS = [
  '2beb07b0-340c-41d7-be33-5aa91757f329',
  '75de302f-1044-4957-8da4-1f67ebefd52b',
  '822639e5-9bf7-40f1-8882-a11140362339',
  '9457f8e9-16ae-43b9-92ee-cbd21f3dded5',
  '9543adcf-ec03-44e2-9233-3c2d3ebae98a',
  '9af3a4df-7707-44e0-b085-fd671c8a354b',
  'fc747edc-cb00-4078-8d6b-1fab2611dae4',
];

const DEMO_PERSON_IDS = [
  '7a93d1e5-3f74-4945-8a65-d7f996083f72',
  '93c72d2e-e65c-44c4-99ad-f87f50349dcf',
  'a2e78a5e-338b-46df-8811-fa08c7d19d35',
  'b1e26fa6-c757-4c88-abfa-4b11f5cf3acf',
  'edf6d445-13a7-4373-9a47-8f89e8c0a877',
];

const DEMO_COMPANY_IDS = [
  '06290608-8bf0-4806-99ae-a715a6a93fad',
  '1f70157c-4ea5-4d81-bc49-e1401abfbb94',
  '9d5bcf43-7d38-4e88-82cb-d6d4ce638bf0',
  'c776ee49-f608-4a77-8cc8-6fe96ae1e43f',
  'f45ee421-8a3e-4aa5-a1cf-7207cc6754e1',
];

// ---------------------------------------------------------------------------
// STEP 2: Parse and import remaining investors
// ---------------------------------------------------------------------------

// All investor files from link-table.json
const ALL_FILES = [
  'investor-chainview-capital.md',
  'investor-foundation-capital.md',
  'investor-halo-capital.md',
  'investor-lattice-fund.md',
  'investor-phaedrus.md',
  'investor-plassa-capital.md',
  'investor-side-door-ventures.md',
  'investor-tbv.md',
  'investor-tmr-vc.md',
  'investor-veris-ventures.md',
  'investor-titan-fund.md',
  'investor-disrupt.md',
  'investor-avenir-group.md',
  'investor-thexchangecompany.md',
  'investor-edge-1-ventures.md',
  'investor-refract.md',
  'angel-ben-aghion.md',
];

function parseFrontmatter(content) {
  const match = content.match(/^---\n([\s\S]*?)\n---/);
  if (!match) return {};
  const fm = {};
  let currentKey = null;
  let currentArray = null;
  for (const line of match[1].split('\n')) {
    if (line.match(/^\s+-\s+/)) {
      const val = line.replace(/^\s+-\s+/, '').trim();
      if (currentArray) currentArray.push(val);
      continue;
    }
    const kvMatch = line.match(/^(\w[\w_]*?):\s*(.*)/);
    if (kvMatch) {
      const [, key, rawVal] = kvMatch;
      if (currentArray && currentKey) { fm[currentKey] = currentArray; currentArray = null; }
      currentKey = key;
      const val = rawVal.trim();
      if (val === '' || val === '[]') { currentArray = []; }
      else if (val === 'true') { fm[key] = true; currentArray = null; }
      else if (val === 'false') { fm[key] = false; currentArray = null; }
      else { fm[key] = val; currentArray = null; }
    }
  }
  if (currentArray && currentKey) fm[currentKey] = currentArray;
  return fm;
}

function parseContacts(content) {
  const contacts = [];
  const tableMatch = content.match(/## Key Contacts\n\|.*\n\|[-| ]+\n((?:\|.*\n)*)/);
  if (!tableMatch) return contacts;
  for (const row of tableMatch[1].split('\n')) {
    if (!row.trim()) continue;
    const cols = row.split('|').map(c => c.trim()).filter(Boolean);
    if (cols.length < 3) continue;
    const [name, role, email, telegram] = cols;
    if (!name || name === 'TBD') continue;
    const nameParts = name.split(' ');
    contacts.push({
      firstName: nameParts[0] || '',
      lastName: nameParts.slice(1).join(' ') || '',
      role: role && role !== 'TBD' ? role : '',
      email: email && email !== 'TBD' && email !== '—' && !email.startsWith('—') ? email : '',
      telegram: telegram && telegram !== 'TBD' && telegram !== '—' && !telegram.startsWith('—') ? telegram : '',
    });
  }
  return contacts;
}

function mapStage(fm) {
  const status = fm.airtable_status || '';
  const outcome_r2 = fm.airtable_outcome_r2 || '';
  if (status === 'Not started') return 'PROSPECTING';
  if (status === 'Reached out' || status === 'Reached Out - Second Time') {
    if (outcome_r2 === 'Due Diligence/IC') return 'DUE_DILIGENCE';
    return 'OUTREACH_SENT';
  }
  if (status === 'Due Diligence') return 'DUE_DILIGENCE';
  if (status === 'Meeting Scheduled') return 'MEETING_SCHEDULED';
  if (status === 'First Meeting Done') return 'FIRST_MEETING_DONE';
  return 'PROSPECTING';
}

function mapEngagementStatus(fm) {
  const sentiment = fm.sentiment || '';
  if (sentiment === 'Cold') return 'ON_ICE';
  return 'ACTIVE';
}

function mapPriority(fm) {
  const p = fm.airtable_priority || '';
  if (p.includes('1')) return 'P1';
  if (p.includes('2')) return 'P2';
  if (p.includes('3') || p === 'Avoid') return 'P3';
  return null;
}

// Only look at the Overview section for firm type, not the whole body
function mapFirmType(content) {
  const overviewMatch = content.match(/## Overview\n([\s\S]*?)(?=\n##|\n---)/);
  const overview = overviewMatch ? overviewMatch[1].toLowerCase() : '';
  if (overview.includes('angel')) return 'ANGEL';
  if (overview.includes('family office')) return 'FAMILY_OFFICE';
  if (overview.includes('syndicate')) return 'SYNDICATE';
  if (overview.includes('connector') || overview.includes('intro source')) return null;
  return 'VC';
}

function mapStageFocus(fm) {
  const stages = fm.airtable_stage || [];
  const mapped = [];
  for (const s of stages) {
    if (s.includes('early')) mapped.push('SEED');
    if (s.toLowerCase().includes('seed')) mapped.push('SEED');
    if (s.includes('Series A')) mapped.push('SERIES_A');
    if (s.toLowerCase().includes('growth')) mapped.push('GROWTH');
    if (s.toLowerCase().includes('pre-seed')) mapped.push('PRE_SEED');
  }
  return [...new Set(mapped)];
}

function parseCheckSize(fm) {
  const raw = fm.airtable_ticket_size || fm.check_size || '';
  if (!raw || raw === 'TBD' || raw === 'N/A') return null;
  const match = raw.match(/([\d.]+)\s*([kKmM])?/);
  if (!match) return null;
  let num = parseFloat(match[1]);
  const unit = (match[2] || '').toLowerCase();
  if (unit === 'k') num *= 1000;
  if (unit === 'm') num *= 1000000;
  return num;
}

// Escape strings for GraphQL inline queries
function esc(str) {
  return str.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n');
}

async function main() {
  console.log('=== STEP 1: Deleting demo data ===\n');

  // Delete engagements first (they reference companies/people)
  for (const id of DEMO_ENGAGEMENT_IDS) {
    try {
      await gql(`mutation { deleteOpportunity(id: "${id}") { id } }`);
      console.log(`  Deleted engagement ${id.slice(0, 8)}`);
    } catch (e) {
      console.log(`  Skip engagement ${id.slice(0, 8)}: ${e.message}`);
    }
  }

  // Delete people
  for (const id of DEMO_PERSON_IDS) {
    try {
      await gql(`mutation { deletePerson(id: "${id}") { id } }`);
      console.log(`  Deleted person ${id.slice(0, 8)}`);
    } catch (e) {
      console.log(`  Skip person ${id.slice(0, 8)}: ${e.message}`);
    }
  }

  // Delete companies
  for (const id of DEMO_COMPANY_IDS) {
    try {
      await gql(`mutation { deleteCompany(id: "${id}") { id } }`);
      console.log(`  Deleted company ${id.slice(0, 8)}`);
    } catch (e) {
      console.log(`  Skip company ${id.slice(0, 8)}: ${e.message}`);
    }
  }

  console.log('\n=== STEP 2: Importing remaining investors ===\n');

  // Get existing companies to skip already-imported ones
  const existingData = await gql('{ companies(first: 100) { edges { node { id name } } } }');
  const existingNames = new Set(existingData.companies.edges.map(e => e.node.name));

  // Get the round ID
  const rounds = await gql('{ fundraiseRounds(first: 5) { edges { node { id name } } } }');
  const round = rounds.fundraiseRounds.edges[0]?.node;
  if (!round) { console.error('No FundraiseRound found'); process.exit(1); }
  console.log(`Using round: ${round.name} [${round.id.slice(0, 8)}]\n`);

  let imported = 0;
  let skipped = 0;

  for (const filename of ALL_FILES) {
    const filepath = join(INVESTOR_DIR, filename);
    let content;
    try { content = readFileSync(filepath, 'utf-8'); }
    catch { console.warn(`  !! Missing: ${filename}`); continue; }

    const fm = parseFrontmatter(content);
    const firmName = fm.fund || filename.replace(/^(investor|angel)-/, '').replace(/-/g, ' ').replace('.md', '');

    if (existingNames.has(firmName)) {
      console.log(`  ⏭ ${firmName} (exists)`);
      skipped++;
      continue;
    }

    console.log(`\n  ── ${firmName} ──`);

    // Create Company
    const firmType = mapFirmType(content);
    const stageFocus = mapStageFocus(fm);
    const checkSize = parseCheckSize(fm);
    const sectorFocus = Array.isArray(fm.airtable_focus) ? fm.airtable_focus.join(', ') : '';
    const geoFocus = Array.isArray(fm.airtable_region) ? fm.airtable_region.join(', ') : '';

    const companyFields = [`name: "${esc(firmName)}"`];
    if (firmType) companyFields.push(`firmType: ${firmType}`);
    if (stageFocus.length) companyFields.push(`stageFocus: [${stageFocus.join(', ')}]`);
    if (sectorFocus) companyFields.push(`sectorFocus: "${esc(sectorFocus)}"`);
    if (geoFocus) companyFields.push(`geoFocus: "${esc(geoFocus)}"`);
    if (fm.can_lead === true) companyFields.push('canLead: true');
    if (fm.can_lead === false) companyFields.push('canLead: false');
    if (checkSize) companyFields.push(`checkMin: { amountMicros: ${checkSize * 1000000}, currencyCode: "USD" }`);

    const companyResult = await gql(`mutation { createCompany(data: { ${companyFields.join(', ')} }) { id name firmType } }`);
    const companyId = companyResult.createCompany.id;
    console.log(`    ✓ Company: ${firmName} (${firmType || 'connector'}) [${companyId.slice(0, 8)}]`);

    // Create Contacts
    const contacts = parseContacts(content);
    const contactIds = [];
    for (const contact of contacts) {
      const pf = [`name: { firstName: "${esc(contact.firstName)}", lastName: "${esc(contact.lastName)}" }`, `companyId: "${companyId}"`];
      if (contact.role) pf.push(`jobTitle: "${esc(contact.role)}"`);
      if (contact.email) pf.push(`emails: { primaryEmail: "${esc(contact.email)}" }`);
      if (contact.telegram) pf.push(`telegramHandle: "${esc(contact.telegram)}"`);
      try {
        const pr = await gql(`mutation { createPerson(data: { ${pf.join(', ')} }) { id name { firstName lastName } } }`);
        contactIds.push(pr.createPerson.id);
        console.log(`    ✓ Contact: ${contact.firstName} ${contact.lastName} (${contact.role})`);
      } catch (e) {
        console.warn(`    ⚠ Contact failed: ${contact.firstName}: ${e.message}`);
      }
    }

    // Create Engagement
    const stage = mapStage(fm);
    const engStatus = mapEngagementStatus(fm);
    const priority = mapPriority(fm);
    const engName = `${firmName} - Seed R2 OD`;

    const ef = [
      `name: "${esc(engName)}"`,
      `companyId: "${companyId}"`,
      `stage: ${stage}`,
      `engagementStatus: ${engStatus}`,
      `fundraiseRoundId: "${round.id}"`,
    ];
    if (contactIds.length > 0) ef.push(`pointOfContactId: "${contactIds[0]}"`);
    if (priority) ef.push(`priority: ${priority}`);

    try {
      const er = await gql(`mutation { createOpportunity(data: { ${ef.join(', ')} }) { id name stage engagementStatus priority } }`);
      console.log(`    ✓ Engagement: stage=${er.createOpportunity.stage} status=${er.createOpportunity.engagementStatus} priority=${er.createOpportunity.priority || '-'}`);
    } catch (e) {
      console.warn(`    ⚠ Engagement failed: ${e.message}`);
    }

    imported++;
  }

  console.log(`\n${'═'.repeat(50)}`);
  console.log(`  Done. Imported: ${imported}, Skipped: ${skipped} (already existed)`);
  console.log(`${'═'.repeat(50)}\n`);
}

main().catch(err => { console.error('Failed:', err.message); process.exit(1); });
