# Airtable Access — Usage Examples

> Examples verified against live Airtable data (Feb 2026).

All commands run from the ks-twentyone project root.

## List VCs with selected fields

```bash
python3 .claude/skills/airtable-access/scripts/airtable_read.py list --fields "VC Name,Priority,Outcome R1" --max 3
```

Real output (first 3 records):
```json
[
  {"id": "rec001KAaYEt9RdU5", "fields": {"VC Name": "Goat Capital", "Priority": "1 - FinTech no CEX", "Outcome R1": "Reached out"}},
  {"id": "recXXX", "fields": {"VC Name": "Lead Edge Capital", "Priority": "1 - FinTech no CEX", "Outcome R1": "Reached out"}},
  {"id": "recXXX", "fields": {"VC Name": "DRW Trading Group", "Priority": "2 - Web3 no CEX", "Outcome R1": "Reached out"}}
]
```

## Search VCs by name

```bash
python3 .claude/skills/airtable-access/scripts/airtable_read.py search "chainview"
```

Returns 1 match: Chainview Capital. Fields present on the record include Website, Investment Focus (Web3/Blockchain/Crypto), Stage Focus (early-stage), Region (Global), Priority "2 - Web3 no CEX", Outcome R2-OD "Due Diligence/IC", OD Warm Intro Priority "Priority 2 - Orange Dao Investor List", and 4 linked contact IDs.

## Get a specific VC record

```bash
python3 .claude/skills/airtable-access/scripts/airtable_read.py get recXXXXXXXXXXXXXX
```

Returns the full record with all fields.

## Get contacts linked to a VC

```bash
python3 .claude/skills/airtable-access/scripts/airtable_read.py contacts recXXXXXXXXXXXXXX
```

Returns all contacts from the Contacts table that are linked to the given VC record ID.

## Search contacts by email or name

```bash
# Email (exact match, tried first)
python3 .claude/skills/airtable-access/scripts/airtable_read.py search-contacts "kerry@example.com"

# Name (fuzzy SEARCH, used when email returns no results)
python3 .claude/skills/airtable-access/scripts/airtable_read.py search-contacts "kerry"
```

`search-contacts "kerry"` returns 2 matches:
- Kerry Kellogg — Partner, no email on file
- Kerry Dwyer — Investor at Affinity Ventures, kerry@affinityventures.co.uk

## List contacts table

```bash
python3 .claude/skills/airtable-access/scripts/airtable_read.py list --table contacts --fields "Name,Email Address,Role" --max 3
```

Real output (first 3 records):
- David Samuel — dsamuel@freestyle.vc, Partner
- Connor Klein — connor@newformcap.com, Investor
- Arda Kirkagac — arda@bekventures.com, Senior Associate

## Filter with a custom formula

```bash
python3 .claude/skills/airtable-access/scripts/airtable_read.py list --filter '{Priority}="1 - FinTech no CEX"' --fields "VC Name,Can Lead,Ticket Size"
```

## Fetch table schema

```bash
python3 .claude/skills/airtable-access/scripts/airtable_read.py schema
```

Returns full metadata for all tables in the base including field definitions and select options.

## Curl fallback (lightweight)

```bash
# Fetch 1 VC record
bash .claude/skills/airtable-access/scripts/airtable-curl.sh vc 'pageSize=1&fields[]=VC+Name'

# Search VCs
bash .claude/skills/airtable-access/scripts/airtable-curl.sh vc 'filterByFormula=SEARCH(LOWER("halo"),LOWER({VC Name}))&pageSize=5'

# List contacts
bash .claude/skills/airtable-access/scripts/airtable-curl.sh contacts 'pageSize=5&fields[]=Name&fields[]=Email+Address'

# Fetch schema
bash .claude/skills/airtable-access/scripts/airtable-curl.sh schema
```

`pageSize=1` returns record `rec001KAaYEt9RdU5` (Goat Capital) with an `offset` key present in the response, confirming pagination is working correctly.
