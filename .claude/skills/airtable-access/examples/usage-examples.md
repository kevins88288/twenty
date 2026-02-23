# Airtable Access — Usage Examples

All commands run from the ks-twentyone project root.

## List VCs with selected fields

```bash
python3 .claude/skills/airtable-access/scripts/airtable_read.py list --fields "VC Name,Priority,Outcome R1" --max 5
```

Output shape:
```json
[
  {
    "id": "recXXXXXXXXXXXXXX",
    "createdTime": "2024-01-15T10:30:00.000Z",
    "fields": {
      "VC Name": "Example Capital",
      "Priority": "1 - FinTech no CEX",
      "Outcome R1": "Meeting in Progress"
    }
  }
]
```

## Search VCs by name

```bash
python3 .claude/skills/airtable-access/scripts/airtable_read.py search "chainview"
```

Returns all VCs where "chainview" appears in the VC Name (case-insensitive).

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

## List contacts table

```bash
python3 .claude/skills/airtable-access/scripts/airtable_read.py list --table contacts --fields "Name,Email Address,Role" --max 10
```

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
