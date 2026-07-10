#!/usr/bin/env node

const TOKEN = process.env.TWENTY_API_TOKEN;
const API = 'http://localhost:3002/graphql';

async function gql(query) {
  const r = await fetch(API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${TOKEN}` },
    body: JSON.stringify({ query }),
  });
  const json = await r.json();
  if (json.errors) throw new Error(json.errors[0].message);
  return json.data;
}

async function main() {
  // Find the round
  const rounds = await gql('{ fundraiseRounds(first: 5) { edges { node { id name } } } }');
  const round = rounds.fundraiseRounds.edges[0]?.node;
  if (!round) { console.log('No round found'); return; }
  console.log('Using round:', round.name, `[${round.id.slice(0, 8)}]`);

  // Get engagements with company info
  const engs = await gql(`{
    opportunities(first: 20) {
      edges { node { id name company { name } fundraiseRoundId } }
    }
  }`);

  for (const e of engs.opportunities.edges) {
    const eng = e.node;
    if (!eng.name.endsWith('Engagement')) continue;

    const firmName = eng.company?.name || 'Unknown';
    const newName = `${firmName} - Seed R2 OD`;

    const updated = await gql(`mutation {
      updateOpportunity(id: "${eng.id}", data: {
        name: "${newName}"
        fundraiseRoundId: "${round.id}"
      }) { id name }
    }`);
    console.log('  Linked:', updated.updateOpportunity.name);
  }

  console.log('\nDone. All engagements linked to round.');
}

main();
