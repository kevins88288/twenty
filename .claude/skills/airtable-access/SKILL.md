---
name: airtable-access
description: Query investor data from the Airtable VC database. Use when the user asks to search VCs, list investors, check pipeline status, look up contacts, or analyze fundraising data from Airtable. Read-only access to VC and Contacts tables.
argument-hint: [action] [query/options]
allowed-tools: Bash(python3 *airtable_read.py*), Bash(bash *airtable-curl.sh*), Read
---

# Airtable Investor Database Access

Read-only access to the VC fundraising pipeline and contacts in Airtable.

## Authentication

Load PAT from `~/.secrets/airtable.env` (format: `AIRTABLE_PAT=pat...`). Never display, log, or embed the token.

## Base Configuration

- **Base ID**: `appN2OZGcghZ0PshA`
- **VC Table**: `tblx5JzKBnd44dX4R` — investor firms, pipeline status, priorities
- **Contacts Table**: `tblLtUd1Yppi6HjgM` — people linked to VC firms
- **API**: `https://api.airtable.com/v0/{baseId}/{tableId}`

## Operations

Use the Python script at `.claude/skills/airtable-access/scripts/airtable_read.py`:

| Command | Description |
|---|---|
| `list [--fields "F1,F2"] [--filter FORMULA] [--max N] [--table vc\|contacts]` | List records with optional field selection, filter, limit |
| `search <query>` | Search VCs by name (case-insensitive fuzzy) |
| `get <recordId>` | Fetch a single VC record by ID |
| `contacts <vcRecordId>` | Get contacts linked to a specific VC |
| `search-contacts <query>` | Search contacts by email (exact) or name (fuzzy) |
| `schema` | Fetch full table schema metadata |

Invocation pattern:
```bash
python3 .claude/skills/airtable-access/scripts/airtable_read.py <command> [args]
```

For lightweight one-off queries, use the curl fallback:
```bash
bash .claude/skills/airtable-access/scripts/airtable-curl.sh <vc|contacts|schema> [query-params]
```

## Available Fields

Refer to `references/schema.md` for the complete field list with IDs, types, and valid select values.

**VC Table key fields**: VC Name, Outcome R1/R2-OD/R3-2MS, Priority, OD Warm Intro Priority, Can Lead, Ticket Size, Investment Focus, Stage Focus, Region, Notes, Contact Name, Contact Email

**Contacts Table key fields**: Name, Email Address, TG, Role, VC (linked), Notes, Linkedin Link

## Token Efficiency Rules

Minimize API calls and response sizes:

1. **Always use `--fields`** to select only needed fields. Fetching all fields wastes tokens.
2. **Use `--filter`** for server-side filtering instead of fetching all records and filtering client-side.
3. **Use `--max`** to cap results when exploring data.
4. **Prefer `search` subcommand** over `list --filter` for simple name lookups.
5. **Use `search-contacts`** instead of listing all contacts — it tries email exact match first.

## Common Formula Patterns

For the `--filter` flag:

```
{Priority}="1 - FinTech no CEX"                              # Exact match
AND({Priority}="Priority", {Can Lead}=TRUE())                 # Compound
SEARCH(LOWER("crypto"), LOWER({Investment Focus}))            # Fuzzy in array
OR(RECORD_ID()="rec1", RECORD_ID()="rec2")                   # Batch by IDs
```

See `references/api-patterns.md` for the full formula reference.

## Rate Limiting

Airtable allows 5 requests/second per base. The Python script handles 429 responses automatically with exponential backoff (1s, 2s, 4s). No action needed.

## Output Format

Scripts output JSON to stdout. When presenting results to the user:

1. Format as markdown tables for readability
2. Include record IDs (needed for cross-referencing and `get` lookups)
3. For array fields (Investment Focus, Stage Focus, Region), join with commas
4. Omit empty fields from display

## Safety

- **Read-only**: Never issue POST, PATCH, PUT, or DELETE requests
- **Token**: Loaded at runtime from file, never embedded in code or output
- **No writes**: Even if asked to update Airtable, decline and explain this skill is read-only
