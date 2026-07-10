#!/usr/bin/env node

// Import VC investor data from markdown files into Twenty CRM
//
// Usage:
//   TWENTY_API_TOKEN=<token> node scripts/import-vc-data.mjs
//
// Reads investor markdown files from ~/workspace/openclaw/11-investors/
// Creates: Companies (firms), People (contacts), Opportunities (engagements)

import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';
import { homedir } from 'os';

const DATA_API = process.env.TWENTY_DATA_URL || 'http://localhost:3002/graphql';
const TOKEN = process.env.TWENTY_API_TOKEN;
const INVESTOR_DIR = join(homedir(), 'workspace/openclaw/11-investors');

// Only import these 5 firms for testing
const IMPORT_FILES = [
  'investor-chainview-capital.md',
  'investor-foundation-capital.md',
  'investor-halo-capital.md',
  'investor-lattice-fund.md',
  'investor-phaedrus.md',
];

if (!TOKEN) {
  console.error('Error: TWENTY_API_TOKEN is required.');
  process.exit(1);
}

// ---------------------------------------------------------------------------
// GraphQL helper
// ---------------------------------------------------------------------------

async function gql(query, variables = {}) {
  const res = await fetch(DATA_API, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${TOKEN}`,
    },
    body: JSON.stringify({ query, variables }),
  });

  const json = await res.json();

  if (json.errors) {
    const msg = json.errors.map((e) => e.message).join('; ');
    throw new Error(`GraphQL: ${msg}`);
  }

  return json.data;
}

// ---------------------------------------------------------------------------
// Parse frontmatter from markdown files
// ---------------------------------------------------------------------------

function parseFrontmatter(content) {
  const match = content.match(/^---\n([\s\S]*?)\n---/);
  if (!match) return {};

  const fm = {};
  let currentKey = null;
  let currentArray = null;

  for (const line of match[1].split('\n')) {
    // Array item
    if (line.match(/^\s+-\s+/)) {
      const val = line.replace(/^\s+-\s+/, '').trim();
      if (currentArray) currentArray.push(val);
      continue;
    }

    // Key-value pair
    const kvMatch = line.match(/^(\w[\w_]*?):\s*(.*)/);
    if (kvMatch) {
      const [, key, rawVal] = kvMatch;

      // Save previous array
      if (currentArray && currentKey) {
        fm[currentKey] = currentArray;
        currentArray = null;
      }

      currentKey = key;
      const val = rawVal.trim();

      if (val === '' || val === '[]') {
        currentArray = [];
      } else if (val === 'true') {
        fm[key] = true;
      } else if (val === 'false') {
        fm[key] = false;
      } else {
        fm[key] = val;
        currentArray = null;
      }
    }
  }

  // Save last array
  if (currentArray && currentKey) {
    fm[currentKey] = currentArray;
  }

  return fm;
}

// Extract contacts table from markdown body
function parseContacts(content) {
  const contacts = [];
  // Match table rows after "Key Contacts" header
  const tableMatch = content.match(/## Key Contacts\n\|.*\n\|[-| ]+\n((?:\|.*\n)*)/);
  if (!tableMatch) return contacts;

  for (const row of tableMatch[1].split('\n')) {
    if (!row.trim()) continue;
    const cols = row.split('|').map((c) => c.trim()).filter(Boolean);
    if (cols.length < 3) continue;

    const [name, role, email, telegram] = cols;
    if (!name || name === 'TBD') continue;

    const nameParts = name.split(' ');
    contacts.push({
      firstName: nameParts[0] || '',
      lastName: nameParts.slice(1).join(' ') || '',
      role: role && role !== 'TBD' ? role : '',
      email: email && email !== 'TBD' && email !== '—' ? email : '',
      telegram: telegram && telegram !== 'TBD' && telegram !== '—' ? telegram : '',
    });
  }

  return contacts;
}

// ---------------------------------------------------------------------------
// Map Airtable status → Twenty pipeline stage
// ---------------------------------------------------------------------------

function mapStage(fm) {
  const status = fm.airtable_status || '';
  const outcome_r2 = fm.airtable_outcome_r2 || '';
  const priority = fm.airtable_priority || '';

  // Check if it's a pass/avoid
  if (priority === 'Avoid') return 'PASSED';

  // Map by Airtable status
  if (status === 'Not started') return 'PROSPECTING';
  if (status === 'Reached out' || status === 'Reached Out - Second Time') {
    // Check outcome_r2 for more detail
    if (outcome_r2 === 'Due Diligence/IC') return 'DUE_DILIGENCE';
    if (outcome_r2 === 'Want Lead') return 'OUTREACH_SENT';
    if (outcome_r2 === 'Not started') return 'OUTREACH_SENT';
    return 'OUTREACH_SENT';
  }
  if (status === 'Due Diligence') return 'DUE_DILIGENCE';
  if (status === 'Meeting Scheduled') return 'MEETING_SCHEDULED';
  if (status === 'First Meeting Done') return 'FIRST_MEETING_DONE';

  return 'PROSPECTING';
}

function mapEngagementStatus(fm) {
  const sentiment = fm.sentiment || '';
  const priority = fm.airtable_priority || '';

  if (priority === 'Avoid') return 'CLOSED';
  if (sentiment === 'Cold') return 'ON_ICE';
  return 'ACTIVE';
}

function mapPriority(fm) {
  const p = fm.airtable_priority || '';
  if (p.startsWith('1')) return 'P1';
  if (p.startsWith('2')) return 'P2';
  if (p.startsWith('3') || p === 'Avoid') return 'P3';
  return null;
}

function mapCloseReason(fm) {
  const priority = fm.airtable_priority || '';
  if (priority === 'Avoid') return 'AVOID';
  return null;
}

function mapFirmType(content) {
  const lower = content.toLowerCase();
  if (lower.includes('angel')) return 'ANGEL';
  if (lower.includes('family office')) return 'FAMILY_OFFICE';
  if (lower.includes('syndicate')) return 'SYNDICATE';
  if (lower.includes('connector') || lower.includes('intro source')) return null;
  return 'VC';
}

function mapStageFocus(fm) {
  const stages = fm.airtable_stage || [];
  const mapped = [];
  for (const s of stages) {
    if (s.includes('early')) mapped.push('SEED');
    if (s.includes('seed') || s.includes('Seed')) mapped.push('SEED');
    if (s.includes('Series A')) mapped.push('SERIES_A');
    if (s.includes('growth') || s.includes('Growth')) mapped.push('GROWTH');
    if (s.includes('pre-seed') || s.includes('Pre-Seed')) mapped.push('PRE_SEED');
  }
  return [...new Set(mapped)];
}

function parseCheckSize(fm) {
  const raw = fm.airtable_ticket_size || fm.check_size || '';
  if (!raw || raw === 'TBD' || raw === 'N/A') return null;

  // Parse things like "400k", "500k-1M", "$250-500k"
  const match = raw.match(/([\d.]+)\s*([kKmM])?/);
  if (!match) return null;

  let num = parseFloat(match[1]);
  const unit = (match[2] || '').toLowerCase();
  if (unit === 'k') num *= 1000;
  if (unit === 'm') num *= 1000000;

  return num;
}

// ---------------------------------------------------------------------------
// Main import
// ---------------------------------------------------------------------------

async function main() {
  console.log('VC Data Import (5 test firms)');
  console.log(`API: ${DATA_API}`);
  console.log(`Source: ${INVESTOR_DIR}\n`);

  // First check if we already have these companies
  const existingData = await gql('{ companies(first: 100) { edges { node { id name } } } }');
  const existingNames = new Set(existingData.companies.edges.map((e) => e.node.name));

  for (const filename of IMPORT_FILES) {
    const filepath = join(INVESTOR_DIR, filename);
    let content;
    try {
      content = readFileSync(filepath, 'utf-8');
    } catch {
      console.warn(`  !! File not found: ${filename}`);
      continue;
    }

    const fm = parseFrontmatter(content);
    const firmName = fm.fund || filename.replace(/^(investor|angel)-/, '').replace('.md', '');

    console.log(`\n${'─'.repeat(50)}`);
    console.log(`  ${firmName}`);
    console.log(`${'─'.repeat(50)}`);

    // Skip if already exists
    if (existingNames.has(firmName)) {
      console.log(`  ⏭ Already exists — skipping`);
      continue;
    }

    // ── Create Company ──
    const firmType = mapFirmType(content);
    const stageFocus = mapStageFocus(fm);
    const checkSize = parseCheckSize(fm);
    const sectorFocus = Array.isArray(fm.airtable_focus) ? fm.airtable_focus.join(', ') : '';
    const geoFocus = Array.isArray(fm.airtable_region) ? fm.airtable_region.join(', ') : '';

    // Build company create mutation dynamically to handle enums
    const companyFields = [`name: "${firmName}"`];
    if (firmType) companyFields.push(`firmType: ${firmType}`);
    if (stageFocus.length) companyFields.push(`stageFocus: [${stageFocus.join(', ')}]`);
    if (sectorFocus) companyFields.push(`sectorFocus: "${sectorFocus}"`);
    if (geoFocus) companyFields.push(`geoFocus: "${geoFocus}"`);
    if (fm.can_lead === true) companyFields.push(`canLead: true`);
    if (fm.can_lead === false) companyFields.push(`canLead: false`);
    if (checkSize) {
      companyFields.push(`checkMin: { amountMicros: ${checkSize * 1000000}, currencyCode: "USD" }`);
    }

    const companyResult = await gql(
      `mutation { createCompany(data: { ${companyFields.join(', ')} }) { id name firmType } }`
    );
    const companyId = companyResult.createCompany.id;
    console.log(`  ✓ Company: ${companyResult.createCompany.name} (${firmType || 'no type'}) [${companyId.slice(0, 8)}]`);

    // ── Create Contacts ──
    const contacts = parseContacts(content);
    const contactIds = [];

    for (const contact of contacts) {
      const personFields = [
        `name: { firstName: "${contact.firstName}", lastName: "${contact.lastName}" }`,
        `companyId: "${companyId}"`,
      ];
      if (contact.role) personFields.push(`jobTitle: "${contact.role}"`);
      if (contact.email) personFields.push(`emails: { primaryEmail: "${contact.email}" }`);
      if (contact.telegram) personFields.push(`telegramHandle: "${contact.telegram}"`);

      try {
        const personResult = await gql(
          `mutation { createPerson(data: { ${personFields.join(', ')} }) { id name { firstName lastName } } }`
        );
        const pid = personResult.createPerson.id;
        contactIds.push(pid);
        console.log(`  ✓ Contact: ${contact.firstName} ${contact.lastName} (${contact.role}) [${pid.slice(0, 8)}]`);
      } catch (e) {
        console.warn(`  ⚠ Contact failed: ${contact.firstName} ${contact.lastName}: ${e.message}`);
      }
    }

    // ── Create Engagement (Opportunity) ──
    const stage = mapStage(fm);
    const engStatus = mapEngagementStatus(fm);
    const priority = mapPriority(fm);
    const closeReason = mapCloseReason(fm);

    const engFields = [
      `name: "${firmName} Engagement"`,
      `companyId: "${companyId}"`,
      `stage: ${stage}`,
      `engagementStatus: ${engStatus}`,
    ];

    if (contactIds.length > 0) {
      engFields.push(`pointOfContactId: "${contactIds[0]}"`);
    }
    if (priority) engFields.push(`priority: ${priority}`);
    if (closeReason) engFields.push(`closeReason: ${closeReason}`);

    try {
      const engResult = await gql(
        `mutation { createOpportunity(data: { ${engFields.join(', ')} }) { id name stage engagementStatus priority } }`
      );
      console.log(`  ✓ Engagement: stage=${engResult.createOpportunity.stage} status=${engResult.createOpportunity.engagementStatus} priority=${engResult.createOpportunity.priority || 'none'}`);
    } catch (e) {
      console.warn(`  ⚠ Engagement failed: ${e.message}`);
    }
  }

  console.log(`\n${'═'.repeat(50)}`);
  console.log('  Import complete. Check Twenty UI to verify.');
  console.log(`${'═'.repeat(50)}\n`);
}

main().catch((err) => {
  console.error('\nImport failed:', err.message);
  process.exit(1);
});
