#!/usr/bin/env node

// VC CRM Data Model Setup Script
// Creates the full VC fundraising data model via Twenty's metadata API.
// No source code changes — everything through the metadata GraphQL API.
//
// Usage:
//   TWENTY_API_TOKEN=<token> node scripts/setup-vc-datamodel.mjs
//
// Prerequisites:
//   - Twenty running on localhost:3002 (or set TWENTY_API_URL)
//   - API token from Settings → Developers → API Keys

const API_URL = process.env.TWENTY_API_URL || 'http://localhost:3002/metadata';
const TOKEN = process.env.TWENTY_API_TOKEN;

if (!TOKEN) {
  console.error('Error: TWENTY_API_TOKEN environment variable is required.');
  console.error('Get one from Twenty → Settings → Developers → API Keys');
  process.exit(1);
}

// ---------------------------------------------------------------------------
// GraphQL helper
// ---------------------------------------------------------------------------

async function gql(query, variables = {}) {
  const res = await fetch(API_URL, {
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
    throw new Error(`GraphQL error: ${msg}`);
  }

  return json.data;
}

// ---------------------------------------------------------------------------
// Step helpers
// ---------------------------------------------------------------------------

function step(label) {
  console.log(`\n${'='.repeat(60)}\n  ${label}\n${'='.repeat(60)}`);
}

function info(msg) {
  console.log(`  → ${msg}`);
}

function skip(msg) {
  console.log(`  ⏭ ${msg} (already exists)`);
}

// ---------------------------------------------------------------------------
// Data model definitions
// ---------------------------------------------------------------------------

// 11 pipeline stages for the Engagement kanban
const PIPELINE_STAGES = [
  { value: 'PROSPECTING', label: 'Prospecting', position: 0, color: 'gray' },
  { value: 'INTRO_NEEDED', label: 'Intro Needed', position: 1, color: 'orange' },
  { value: 'OUTREACH_SENT', label: 'Outreach Sent', position: 2, color: 'yellow' },
  { value: 'MEETING_SCHEDULED', label: 'Meeting Scheduled', position: 3, color: 'sky' },
  { value: 'FIRST_MEETING_DONE', label: 'First Meeting Done', position: 4, color: 'blue' },
  { value: 'PARTNER_MEETING', label: 'Partner Meeting', position: 5, color: 'purple' },
  { value: 'DUE_DILIGENCE', label: 'Due Diligence', position: 6, color: 'turquoise' },
  { value: 'INVESTMENT_COMMITTEE', label: 'Investment Committee', position: 7, color: 'pink' },
  { value: 'TERM_SHEET', label: 'Term Sheet', position: 8, color: 'green' },
  { value: 'COMMITTED', label: 'Committed', position: 9, color: 'green' },
  { value: 'PASSED', label: 'Passed', position: 10, color: 'red' },
];

const CLOSE_REASONS = [
  { value: 'REJECTED_VALUATION', label: 'Rejected - Valuation', position: 0, color: 'red' },
  { value: 'REJECTED_GEO', label: 'Rejected - Geo', position: 1, color: 'red' },
  { value: 'REJECTED_THESIS', label: 'Rejected - Thesis', position: 2, color: 'red' },
  { value: 'REJECTED_COMPETITOR', label: 'Rejected - Competitor', position: 3, color: 'red' },
  { value: 'REJECTED_TRACTION', label: 'Rejected - Traction', position: 4, color: 'red' },
  { value: 'REJECTED_POST_DD', label: 'Rejected - Post DD', position: 5, color: 'red' },
  { value: 'REJECTED_GENERIC', label: 'Rejected - Generic', position: 6, color: 'orange' },
  { value: 'WENT_COLD', label: 'Went Cold', position: 7, color: 'gray' },
  { value: 'AVOID', label: 'Avoid', position: 8, color: 'red' },
];

const ENGAGEMENT_STATUSES = [
  { value: 'ACTIVE', label: 'Active', position: 0, color: 'green' },
  { value: 'ON_ICE', label: 'On Ice', position: 1, color: 'sky' },
  { value: 'CLOSED', label: 'Closed', position: 2, color: 'gray' },
];

const PRIORITY_OPTIONS = [
  { value: 'P1', label: 'P1', position: 0, color: 'red' },
  { value: 'P2', label: 'P2', position: 1, color: 'orange' },
  { value: 'P3', label: 'P3', position: 2, color: 'yellow' },
];

const OUTREACH_TYPES = [
  { value: 'WARM_INTRO', label: 'Warm Intro', position: 0, color: 'green' },
  { value: 'COLD_OUTREACH', label: 'Cold Outreach', position: 1, color: 'sky' },
  { value: 'CONFERENCE', label: 'Conference', position: 2, color: 'purple' },
  { value: 'INBOUND', label: 'Inbound', position: 3, color: 'turquoise' },
];

const FIRM_TYPES = [
  { value: 'VC', label: 'VC', position: 0, color: 'blue' },
  { value: 'ANGEL', label: 'Angel', position: 1, color: 'green' },
  { value: 'SYNDICATE', label: 'Syndicate', position: 2, color: 'purple' },
  { value: 'FAMILY_OFFICE', label: 'Family Office', position: 3, color: 'orange' },
  { value: 'CORP_VC', label: 'Corp VC', position: 4, color: 'turquoise' },
];

const STAGE_FOCUS_OPTIONS = [
  { value: 'PRE_SEED', label: 'Pre-Seed', position: 0, color: 'gray' },
  { value: 'SEED', label: 'Seed', position: 1, color: 'green' },
  { value: 'SERIES_A', label: 'Series A', position: 2, color: 'blue' },
  { value: 'SERIES_B', label: 'Series B', position: 3, color: 'purple' },
  { value: 'GROWTH', label: 'Growth', position: 4, color: 'orange' },
];

const ROUND_TYPES = [
  { value: 'PRE_SEED', label: 'Pre-Seed', position: 0, color: 'gray' },
  { value: 'SEED', label: 'Seed', position: 1, color: 'green' },
  { value: 'SERIES_A', label: 'Series A', position: 2, color: 'blue' },
  { value: 'BRIDGE', label: 'Bridge', position: 3, color: 'orange' },
  { value: 'CONVERTIBLE', label: 'Convertible Note', position: 4, color: 'yellow' },
];

const ROUND_STATUSES = [
  { value: 'PLANNING', label: 'Planning', position: 0, color: 'gray' },
  { value: 'ACTIVE', label: 'Active', position: 1, color: 'green' },
  { value: 'CLOSING', label: 'Closing', position: 2, color: 'orange' },
  { value: 'CLOSED', label: 'Closed', position: 3, color: 'blue' },
];

const INTERACTION_CHANNELS = [
  { value: 'EMAIL', label: 'Email', position: 0, color: 'blue' },
  { value: 'CALL', label: 'Call', position: 1, color: 'green' },
  { value: 'MEETING', label: 'Meeting', position: 2, color: 'purple' },
  { value: 'TELEGRAM', label: 'Telegram', position: 3, color: 'sky' },
  { value: 'LINKEDIN', label: 'LinkedIn', position: 4, color: 'blue' },
  { value: 'WHATSAPP', label: 'WhatsApp', position: 5, color: 'green' },
];

const INTERACTION_DIRECTIONS = [
  { value: 'INBOUND', label: 'Inbound', position: 0, color: 'green' },
  { value: 'OUTBOUND', label: 'Outbound', position: 1, color: 'orange' },
];

// ---------------------------------------------------------------------------
// Lookup helpers
// ---------------------------------------------------------------------------

async function findObjectByName(nameSingular) {
  // First, find the object ID from the list
  const listData = await gql(`
    query {
      objects(paging: { first: 100 }) {
        edges {
          node {
            id
            nameSingular
            namePlural
            labelSingular
            labelPlural
            isCustom
            isActive
          }
        }
      }
    }
  `);

  const objects = listData.objects.edges.map((e) => e.node);
  const obj = objects.find((o) => o.nameSingular === nameSingular);
  if (!obj) return null;

  // Then fetch the full object with all fields using singular query
  // (nested fields pagination is unreliable on the plural objects query)
  const data = await gql(`
    query GetObject($id: UUID!) {
      object(id: $id) {
        id
        nameSingular
        namePlural
        labelSingular
        labelPlural
        isCustom
        isActive
        fields(paging: { first: 200 }) {
          edges {
            node {
              id
              name
              label
              type
              isCustom
              isActive
              options
            }
          }
        }
      }
    }
  `, { id: obj.id });

  return data.object;
}

function findField(objectNode, fieldName) {
  if (!objectNode?.fields?.edges) return null;
  const fields = objectNode.fields.edges.map((e) => e.node);
  return fields.find((f) => f.name === fieldName) || null;
}

// ---------------------------------------------------------------------------
// Mutation helpers
// ---------------------------------------------------------------------------

async function createField(objectMetadataId, fieldDef) {
  const { name, label, type, description, icon, options, isNullable, defaultValue, settings, relationCreationPayload } = fieldDef;

  const field = {
    objectMetadataId,
    type,
    name,
    label,
    isNullable: isNullable ?? true,
  };

  if (description) field.description = description;
  if (icon) field.icon = icon;
  if (options) field.options = options;
  if (defaultValue !== undefined) field.defaultValue = defaultValue;
  if (settings) field.settings = settings;
  if (relationCreationPayload) field.relationCreationPayload = relationCreationPayload;

  const data = await gql(
    `mutation CreateOneField($input: CreateOneFieldMetadataInput!) {
      createOneField(input: $input) {
        id
        name
        label
        type
      }
    }`,
    { input: { field } }
  );

  info(`Created field: ${data.createOneField.label} (${data.createOneField.type})`);
  return data.createOneField;
}

async function createObject(objectDef) {
  const data = await gql(
    `mutation CreateOneObject($input: CreateOneObjectInput!) {
      createOneObject(input: $input) {
        id
        nameSingular
        namePlural
        labelSingular
        labelPlural
      }
    }`,
    { input: { object: objectDef } }
  );

  info(`Created object: ${data.createOneObject.labelSingular}`);
  return data.createOneObject;
}

async function updateObject(id, update) {
  const data = await gql(
    `mutation UpdateOneObject($input: UpdateOneObjectInput!) {
      updateOneObject(input: $input) {
        id
        labelSingular
        labelPlural
        nameSingular
      }
    }`,
    { input: { id, update } }
  );

  info(`Updated object: ${data.updateOneObject.labelSingular}`);
  return data.updateOneObject;
}

async function updateField(id, update) {
  const data = await gql(
    `mutation UpdateOneField($input: UpdateOneFieldMetadataInput!) {
      updateOneField(input: $input) {
        id
        name
        label
        options
      }
    }`,
    { input: { id, update } }
  );

  info(`Updated field: ${data.updateOneField.label}`);
  return data.updateOneField;
}

async function createView(viewDef) {
  const data = await gql(
    `mutation CreateCoreView($input: CreateViewInput!) {
      createCoreView(input: $input) {
        id
        name
        type
      }
    }`,
    { input: viewDef }
  );

  info(`Created view: ${data.createCoreView.name} (${data.createCoreView.type})`);
  return data.createCoreView;
}

async function createViewGroup(groupDef) {
  // CreateViewGroupInput: { viewId!, fieldValue!, position?, isVisible? }
  const data = await gql(
    `mutation CreateCoreViewGroup($input: CreateViewGroupInput!) {
      createCoreViewGroup(input: $input) {
        id
        fieldValue
        position
      }
    }`,
    { input: groupDef }
  );
  return data.createCoreViewGroup;
}

// Safely add a field — skip if it already exists
async function ensureField(objectNode, objectId, fieldDef) {
  const existing = findField(objectNode, fieldDef.name);
  if (existing) {
    skip(`${fieldDef.label} on ${objectNode.labelSingular}`);
    return existing;
  }
  return createField(objectId, fieldDef);
}

// ---------------------------------------------------------------------------
// Main setup
// ---------------------------------------------------------------------------

async function main() {
  console.log('VC CRM Data Model Setup');
  console.log(`API: ${API_URL}`);

  // ------------------------------------------------------------------
  // 1. Extend Company with VC fields
  // ------------------------------------------------------------------
  step('1. Extending Company with VC fields');

  let company = await findObjectByName('company');
  if (!company) throw new Error('Company object not found — is Twenty initialized?');
  info(`Found Company object: ${company.id}`);

  const companyFields = [
    {
      name: 'firmType',
      label: 'Firm Type',
      type: 'SELECT',
      icon: 'IconBuildingSkyscraper',
      description: 'Type of investment firm',
      options: FIRM_TYPES,
    },
    {
      name: 'stageFocus',
      label: 'Stage Focus',
      type: 'MULTI_SELECT',
      icon: 'IconTargetArrow',
      description: 'Investment stage preferences',
      options: STAGE_FOCUS_OPTIONS,
    },
    {
      name: 'sectorFocus',
      label: 'Sector Focus',
      type: 'TEXT',
      icon: 'IconCategory',
      description: 'Sector/industry focus areas (e.g. SaaS, Fintech, AI)',
    },
    {
      name: 'geoFocus',
      label: 'Geo Focus',
      type: 'TEXT',
      icon: 'IconMap',
      description: 'Geographic investment focus',
    },
    {
      name: 'fundSize',
      label: 'Fund Size',
      type: 'CURRENCY',
      icon: 'IconPigMoney',
      description: 'Total fund size',
    },
    {
      name: 'checkMin',
      label: 'Check Min',
      type: 'CURRENCY',
      icon: 'IconCurrencyDollar',
      description: 'Minimum check size',
    },
    {
      name: 'checkMax',
      label: 'Check Max',
      type: 'CURRENCY',
      icon: 'IconCurrencyDollar',
      description: 'Maximum check size',
    },
    {
      name: 'canLead',
      label: 'Can Lead',
      type: 'BOOLEAN',
      icon: 'IconStar',
      description: 'Whether this firm can lead a round',
    },
  ];

  for (const field of companyFields) {
    await ensureField(company, company.id, field);
  }

  // ------------------------------------------------------------------
  // 2. Extend Person with VC fields
  // ------------------------------------------------------------------
  step('2. Extending Person with VC fields');

  let person = await findObjectByName('person');
  if (!person) throw new Error('Person object not found');
  info(`Found Person object: ${person.id}`);

  const personFields = [
    {
      name: 'telegramHandle',
      label: 'Telegram',
      type: 'TEXT',
      icon: 'IconBrandTelegram',
      description: 'Telegram username',
    },
    {
      name: 'introSource',
      label: 'Intro Source',
      type: 'TEXT',
      icon: 'IconUserPlus',
      description: 'How the contact was introduced',
    },
  ];

  for (const field of personFields) {
    await ensureField(person, person.id, field);
  }

  // ------------------------------------------------------------------
  // 3. Rename Opportunity → Engagement + update pipeline stages
  // ------------------------------------------------------------------
  step('3. Renaming Opportunity → Engagement and setting 11 pipeline stages');

  let opportunity = await findObjectByName('opportunity');
  if (!opportunity) throw new Error('Opportunity object not found');
  info(`Found Opportunity object: ${opportunity.id}`);

  // Rename to Engagement
  if (opportunity.labelSingular !== 'Engagement') {
    await updateObject(opportunity.id, {
      labelSingular: 'Engagement',
      labelPlural: 'Engagements',
      icon: 'IconHandshake',
      description: 'VC firm engagement pipeline — tracks fundraising conversations from prospecting to commitment',
    });
  } else {
    skip('Opportunity already renamed to Engagement');
  }

  // Update stage field options to 11 pipeline stages
  const stageField = findField(opportunity, 'stage');
  if (stageField) {
    // Check if already updated by looking for our first custom value
    const currentOptions = stageField.options || [];
    const alreadyUpdated = currentOptions.some((o) => o.value === 'PROSPECTING');
    if (alreadyUpdated) {
      skip('Stage field already has pipeline stages');
    } else {
      await updateField(stageField.id, {
        options: PIPELINE_STAGES,
        defaultValue: "'PROSPECTING'",
      });
      info('Updated stage field with 11 pipeline stages');
    }
  } else {
    throw new Error('stage field not found on Opportunity');
  }

  // Add closeReason field
  await ensureField(opportunity, opportunity.id, {
    name: 'closeReason',
    label: 'Close Reason',
    type: 'SELECT',
    icon: 'IconX',
    description: 'Why the engagement ended (when stage = Passed)',
    options: CLOSE_REASONS,
  });

  // Add engagement status field
  await ensureField(opportunity, opportunity.id, {
    name: 'engagementStatus',
    label: 'Engagement Status',
    type: 'SELECT',
    icon: 'IconActivity',
    description: 'Whether this engagement is active, paused, or closed',
    options: ENGAGEMENT_STATUSES,
    defaultValue: "'ACTIVE'",
  });

  // Add priority field
  await ensureField(opportunity, opportunity.id, {
    name: 'priority',
    label: 'Priority',
    type: 'SELECT',
    icon: 'IconFlag',
    description: 'Engagement priority level',
    options: PRIORITY_OPTIONS,
  });

  // Add outreach type field
  await ensureField(opportunity, opportunity.id, {
    name: 'outreachType',
    label: 'Outreach Type',
    type: 'SELECT',
    icon: 'IconSend',
    description: 'How the initial contact was made',
    options: OUTREACH_TYPES,
  });

  // ------------------------------------------------------------------
  // 4. Create FundraiseRound custom object
  // ------------------------------------------------------------------
  step('4. Creating FundraiseRound custom object');

  let fundraiseRound = await findObjectByName('fundraiseRound');
  if (!fundraiseRound) {
    const created = await createObject({
      nameSingular: 'fundraiseRound',
      namePlural: 'fundraiseRounds',
      labelSingular: 'Fundraise Round',
      labelPlural: 'Fundraise Rounds',
      description: 'A fundraising round being raised',
      icon: 'IconCoin',
    });
    // Re-fetch to get fields
    fundraiseRound = await findObjectByName('fundraiseRound');
  } else {
    skip('FundraiseRound');
  }

  const roundFields = [
    {
      name: 'roundType',
      label: 'Round Type',
      type: 'SELECT',
      icon: 'IconCategory',
      description: 'Type of fundraising round',
      options: ROUND_TYPES,
    },
    {
      name: 'targetAmount',
      label: 'Target Amount',
      type: 'CURRENCY',
      icon: 'IconTargetArrow',
      description: 'Target raise amount',
    },
    {
      name: 'raisedAmount',
      label: 'Raised Amount',
      type: 'CURRENCY',
      icon: 'IconCurrencyDollar',
      description: 'Amount raised so far',
    },
    {
      name: 'roundStatus',
      label: 'Status',
      type: 'SELECT',
      icon: 'IconLoader',
      description: 'Current round status',
      options: ROUND_STATUSES,
    },
    {
      name: 'startDate',
      label: 'Start Date',
      type: 'DATE_TIME',
      icon: 'IconCalendar',
      description: 'When the round opened',
    },
    {
      name: 'closeDate',
      label: 'Close Date',
      type: 'DATE_TIME',
      icon: 'IconCalendarEvent',
      description: 'Target or actual close date',
    },
    {
      name: 'isCurrent',
      label: 'Current Round',
      type: 'BOOLEAN',
      icon: 'IconStar',
      description: 'Whether this is the active round',
    },
  ];

  for (const field of roundFields) {
    await ensureField(fundraiseRound, fundraiseRound.id, field);
  }

  // ------------------------------------------------------------------
  // 5. Create Interaction custom object
  // ------------------------------------------------------------------
  step('5. Creating Interaction custom object');

  let interaction = await findObjectByName('interaction');
  if (!interaction) {
    const created = await createObject({
      nameSingular: 'interaction',
      namePlural: 'interactions',
      labelSingular: 'Interaction',
      labelPlural: 'Interactions',
      description: 'Structured log of meetings, calls, and communications with investors',
      icon: 'IconMessages',
    });
    interaction = await findObjectByName('interaction');
  } else {
    skip('Interaction');
  }

  const interactionFields = [
    {
      name: 'channel',
      label: 'Channel',
      type: 'SELECT',
      icon: 'IconDevices',
      description: 'Communication channel',
      options: INTERACTION_CHANNELS,
    },
    {
      name: 'direction',
      label: 'Direction',
      type: 'SELECT',
      icon: 'IconArrowsLeftRight',
      description: 'Was this inbound or outbound?',
      options: INTERACTION_DIRECTIONS,
    },
    {
      name: 'interactionDate',
      label: 'Date',
      type: 'DATE_TIME',
      icon: 'IconCalendar',
      description: 'When the interaction occurred',
    },
    {
      name: 'subject',
      label: 'Subject',
      type: 'TEXT',
      icon: 'IconFileText',
      description: 'Brief subject or title',
    },
    {
      name: 'content',
      label: 'Content',
      type: 'RICH_TEXT_V2',
      icon: 'IconNote',
      description: 'Detailed notes on the interaction',
    },
    {
      name: 'outcome',
      label: 'Outcome',
      type: 'TEXT',
      icon: 'IconChecklist',
      description: 'What was the result or next step?',
    },
  ];

  for (const field of interactionFields) {
    await ensureField(interaction, interaction.id, field);
  }

  // ------------------------------------------------------------------
  // 6. Create relations
  // ------------------------------------------------------------------
  step('6. Creating relations');

  // Re-fetch objects to get latest field lists
  opportunity = await findObjectByName('opportunity');
  fundraiseRound = await findObjectByName('fundraiseRound');
  interaction = await findObjectByName('interaction');
  person = await findObjectByName('person');
  company = await findObjectByName('company');

  // Engagement → FundraiseRound (many engagements per round)
  if (!findField(opportunity, 'fundraiseRound')) {
    await createField(opportunity.id, {
      name: 'fundraiseRound',
      label: 'Fundraise Round',
      type: 'RELATION',
      icon: 'IconCoin',
      description: 'Which fundraising round this engagement belongs to',
      relationCreationPayload: {
        type: 'MANY_TO_ONE',
        targetObjectMetadataId: fundraiseRound.id,
        targetFieldLabel: 'Engagements',
        targetFieldIcon: 'IconHandshake',
      },
    });
  } else {
    skip('Engagement → FundraiseRound relation');
  }

  // Interaction → Person
  if (!findField(interaction, 'person')) {
    await createField(interaction.id, {
      name: 'person',
      label: 'Contact',
      type: 'RELATION',
      icon: 'IconUser',
      description: 'The person this interaction was with',
      relationCreationPayload: {
        type: 'MANY_TO_ONE',
        targetObjectMetadataId: person.id,
        targetFieldLabel: 'Interactions',
        targetFieldIcon: 'IconMessages',
      },
    });
  } else {
    skip('Interaction → Person relation');
  }

  // Interaction → Engagement
  if (!findField(interaction, 'engagement')) {
    await createField(interaction.id, {
      name: 'engagement',
      label: 'Engagement',
      type: 'RELATION',
      icon: 'IconHandshake',
      description: 'The firm engagement this interaction relates to',
      relationCreationPayload: {
        type: 'MANY_TO_ONE',
        targetObjectMetadataId: opportunity.id,
        targetFieldLabel: 'Interactions',
        targetFieldIcon: 'IconMessages',
      },
    });
  } else {
    skip('Interaction → Engagement relation');
  }

  // Interaction → Company (direct link to firm)
  if (!findField(interaction, 'company')) {
    await createField(interaction.id, {
      name: 'company',
      label: 'Firm',
      type: 'RELATION',
      icon: 'IconBuildingSkyscraper',
      description: 'The firm this interaction was with',
      relationCreationPayload: {
        type: 'MANY_TO_ONE',
        targetObjectMetadataId: company.id,
        targetFieldLabel: 'Interactions',
        targetFieldIcon: 'IconMessages',
      },
    });
  } else {
    skip('Interaction → Company relation');
  }

  // ------------------------------------------------------------------
  // 7. Create views
  // ------------------------------------------------------------------
  step('7. Creating views');

  // Re-fetch engagement to get the stage field ID for kanban
  opportunity = await findObjectByName('opportunity');
  const updatedStageField = findField(opportunity, 'stage');
  const priorityField = findField(opportunity, 'priority');

  // Pipeline kanban view (grouped by stage)
  try {
    const pipelineView = await createView({
      name: 'Pipeline',
      objectMetadataId: opportunity.id,
      type: 'KANBAN',
      icon: 'IconLayoutKanban',
      mainGroupByFieldMetadataId: updatedStageField.id,
      position: 0,
    });

    // Create view groups for each pipeline stage
    for (const stage of PIPELINE_STAGES) {
      await createViewGroup({
        viewId: pipelineView.id,
        fieldValue: stage.value,
        position: stage.position,
        isVisible: true,
      });
    }
  } catch (e) {
    if (e.message.includes('already exists') || e.message.includes('duplicate')) {
      skip('Pipeline kanban view');
    } else {
      console.warn(`  ⚠ Pipeline view creation issue: ${e.message}`);
    }
  }

  // By Priority kanban view
  if (priorityField) {
    try {
      const priorityView = await createView({
        name: 'By Priority',
        objectMetadataId: opportunity.id,
        type: 'KANBAN',
        icon: 'IconFlag',
        mainGroupByFieldMetadataId: priorityField.id,
        position: 1,
      });

      for (const p of PRIORITY_OPTIONS) {
        await createViewGroup({
          viewId: priorityView.id,
          fieldValue: p.value,
          position: p.position,
          isVisible: true,
        });
      }
    } catch (e) {
      if (e.message.includes('already exists') || e.message.includes('duplicate')) {
        skip('By Priority kanban view');
      } else {
        console.warn(`  ⚠ Priority view creation issue: ${e.message}`);
      }
    }
  }

  // ------------------------------------------------------------------
  // Done
  // ------------------------------------------------------------------
  step('Setup Complete');
  console.log(`
  Data model created:

  Standard Objects Extended:
    Company  → +firmType, +stageFocus, +sectorFocus, +geoFocus,
               +fundSize, +checkMin, +checkMax, +canLead
    Person   → +telegramHandle, +introSource

  Opportunity → Renamed to "Engagement":
    stage          → 11 pipeline stages (kanban)
    closeReason    → 9 rejection/close reasons
    engagementStatus → Active / On Ice / Closed
    priority       → P1 / P2 / P3
    outreachType   → Warm Intro / Cold / Conference / Inbound
    fundraiseRound → relation to FundraiseRound

  Custom Objects Created:
    FundraiseRound → roundType, targetAmount, raisedAmount, status,
                     startDate, closeDate, isCurrent
    Interaction    → channel, direction, date, subject, content,
                     outcome, person, engagement, company

  Views:
    Pipeline       → Kanban by stage (11 columns)
    By Priority    → Kanban by priority (P1/P2/P3)

  Next steps:
    1. Open Twenty UI and verify the data model
    2. Create an API key if you haven't (Settings → Developers)
    3. Import your VC data (Phase 3)
  `);
}

main().catch((err) => {
  console.error('\nSetup failed:', err.message);
  process.exit(1);
});
