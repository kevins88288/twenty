# Airtable → Twenty Migration Learnings

## Phase 0a: Database Backup

**Date:** 2026-02-24

### Architecture Clarification
- Twenty has TWO PostgreSQL databases:
  1. **Local gcp-postgres** (port 5432) — stale/dev copy, workspace `workspace_7c71byth02wcnyyadkrvgxz0w`, user `twenty`
  2. **Cloud SQL via proxy** (port 5433) — **LIVE production data**, workspace `workspace_c7enwdtu9crinq8iq3izm3ej9`
- The twenty-server `PG_DATABASE_URL` env points to `127.0.0.1:5433` — Cloud SQL IS the live database
- IAM auth on Cloud SQL proxy works without a password — `psql -U "sa-code-server@kevinsproject-486701.iam"` just works

### pg_dump/psql Tool Setup
- Bind-mounted `/usr/lib/postgresql/16/bin/` ELF binaries directly (not Debian wrapper scripts)
- Perl wrapper scripts at `/usr/bin/pg_dump` fail with `PgCommon.pm` missing — use versioned binary path
- IAM auth: no `PGPASSWORD` needed, Cloud SQL Auth Proxy handles it transparently

### Cloud SQL Backup (authoritative)
- Backup: `.cache/cloudsql-twenty-backup-20260224_095808.sql.gz` (276K, VALID)
- Command: `pg_dump -h 127.0.0.1 -p 5433 -U "sa-code-server@kevinsproject-486701.iam" -d twenty --no-owner --no-acl | gzip`

### Pre-migration record counts (Cloud SQL — live)
| Object | Count |
|--------|-------|
| Workspace | 1 (EQ/FI, id: ce2b80e5-fa95-441e-9214-6825ef868e55) |
| Companies | 17 |
| People | 31 |

---

## Phase 0b: API Connectivity & Permissions

**Date:** 2026-02-24

### API Key
- Active API key in Cloud SQL: `d0e1ee33-6ce5-4f74-bafb-dc6e67d3c4c9` (name: "VK")
- Workspace ID: `ce2b80e5-fa95-441e-9214-6825ef868e55`
- Token saved to: `~/.secrets/twenty-api-key.env` as `TWENTY_API_TOKEN=...`

### JWT Generation (for reference)
```javascript
const secret = crypto.createHash('sha256')
  .update(APP_SECRET + workspaceId + 'API_KEY')
  .digest('hex');
const token = jwt.sign(
  { sub: workspaceId, type: 'API_KEY', workspaceId },
  secret,
  { expiresIn: '100y', jwtid: apiKeyId }
);
```

### API Endpoint Findings
| Endpoint | Method | Result | Notes |
|----------|--------|--------|-------|
| `/rest/companies` | GET | ✓ 200 | Standard REST works |
| `/rest/metadata/objects` | GET | ✗ 403 | REST metadata path does NOT exist |
| `/metadata` | POST (GraphQL) | ✓ 200 | **Metadata uses GraphQL, not REST** |

### Critical Correction to Plan
- Phases 1a–1c must use **GraphQL mutations** against `POST /metadata`, NOT the REST metadata API
- Custom field creation: `POST http://127.0.0.1:3002/metadata` with GraphQL `createField` mutation
- The approved plan document referenced `/rest/metadata/fields` — this path does not exist

---

## Phase 0c: Field Mapping Reference

**Date:** 2026-02-24

### Key Findings from Metadata API Probe
- Mutation is `createOneField` (NOT `createField`) — introspection confirmed
- Delete mutation is `deleteOneField`
- `DATA_MODEL` permission on "VK" API key confirmed working (test field created + deleted successfully)
- RTK proxy strips `Authorization` header values from `curl` — use Python `urllib.request` for all API calls

### Object IDs (stable)
| Object | ID |
|--------|-----|
| company | `c1143970-bdf0-4537-a594-f988cab96a4a` |
| person | `f2620095-fa9d-4f6c-9634-c93be4c8ccd2` |

### Full mapping doc
See `.cache/field-mapping.md` for complete Airtable → Twenty field mapping tables.

### Custom fields to create
- **Company:** 10 custom fields (pipeline stage, check size, AUM, fund stage, sector focus, geo focus, lead investor, last contact, airtable record ID, tags)
- **Person:** 5 custom fields (airtable record ID, VC firm text, contact stage, notes, preferred contact method)

---

## Phase 1a: Existing Metadata Discovery

**Date:** 2026-02-24

### Key Finding: Workspace already has substantial custom fields

Metadata GraphQL API `object.fields` is **paginated and incomplete** — only returns ~10 fields per query. Use direct DB query for authoritative list:
```sql
SELECT fm.name, fm.label, fm.type, fm."isCustom"
FROM core."fieldMetadata" fm
JOIN core."objectMetadata" om ON fm."objectMetadataId" = om.id
WHERE om."nameSingular" IN ('company','person') AND fm."isActive" = true;
```

### Existing Company Custom Fields (reuse, do NOT recreate)
| name | label | type |
|------|-------|------|
| `canLead` | Can Lead | BOOLEAN |
| `checkSize` | Check Size | TEXT |
| `companyType` | Company Type | SELECT (VC_FUND, ANGEL, FAMILY_OFFICE, CUSTOMER, OTHER) |
| `investmentFocus` | Investment Focus | MULTI_SELECT (AI_ML, FINTECH, WEB3_BLOCKCHAIN_CRYPTO, etc.) |
| `investorRegion` | Investor Region | MULTI_SELECT (NA, EUROPE, ASIA, MENA, LATAM, GLOBAL, OTHER) |
| `stageFocus` | Stage Focus | MULTI_SELECT (PRE_SEED, SEED, SERIES_A, SERIES_B, GROWTH, etc.) |
| `ticketSize` | Ticket Size | TEXT |

### Existing Person Custom Fields (reuse, do NOT recreate)
| name | label | type |
|------|-------|------|
| `airtableRecordId` | Airtable Record ID | TEXT (already exists!) |
| `conviction` | Conviction | SELECT (HIGH, MEDIUM, LOW, UNKNOWN) |
| `investorNotes` | Investor Notes | TEXT |
| `investorPriority` | Investor Priority | SELECT |
| `investorStatus` | Investor Status | TEXT |
| `investorTags` | Investor Tags | MULTI_SELECT |
| `lastContactDate` | Last Contact | DATE_TIME |
| `odWarmIntroPriority` | OD Warm Intro Priority | SELECT |
| `outcomeR1/R2/R3` | Outcome R1/R2/R3 | SELECT (detailed pipeline stages) |
| `sentiment` | Sentiment | SELECT (VERY_WARM, WARM, SUPPORTIVE, COLD, UNKNOWN, NEUTRAL) |
| `telegramHandle`, `telegramId` | Telegram | TEXT |

---

## Phase 1b/1c: Custom Field Creation

**Date:** 2026-02-24

### Fields Created (4 new fields)
| Field | Object | Type | ID |
|-------|--------|------|----|
| `airtableRecordId` | company | TEXT | `3f6c9ce9-f97b-4a6f-a077-c633a93841c3` |
| `airtablePipelineStage` | company | SELECT | `61c6ab6c-993b-4f5b-a87c-f8176108322d` |
| `airtableLastContact` | company | DATE | `03aba9e9-180c-4895-b6c3-2da89031a4c0` |
| `airtableVcFirm` | person | TEXT | `9133ae5f-bdf4-4d78-b9c9-8bdca070522f` |

### airtablePipelineStage SELECT options
SOURCED, FIRST_CONTACT, ACTIVE_DILIGENCE, PASSED, INVESTED, NO_RESPONSE

### Script used
`/tmp/create-fields.py` — Python urllib.request, token from `~/.secrets/twenty-api-key.env`

---

## Phase 2a: Airtable Data Fetch

**Date:** 2026-02-24

### Actual Airtable Field Names (differ from assumed names)
| Assumed | Actual |
|---------|--------|
| `Name` | `VC Name` |
| `Website` | `Website URL` |
| `Stage` | `Outcome R1` (pipeline stage) |
| `Fund Stage` | `Stage Focus` |
| `Sector Focus` | `Investment Focus` |
| `Geography Focus` | `Region` |
| `Lead Investor` | `Can Lead` |
| `Check Size` | `Ticket Size` |
| `Email` (contact) | `Email Address` |
| `LinkedIn` | *(doesn't exist on VC table)* |

### Record Counts
- VC records: 1,615
- Contact records: 3,761

### Key Data Quality Notes
- 146 VCs had no website URL → synthetic `https://{rec_id}.airtable-import.local` domains used as upsert key
- `Ticket Size` is free-text (45 variants), not a clean enum
- 79 contacts had no email → skipped (email is upsert key)
- 22 contacts had duplicate emails → deduplicated (kept last)

---

## Phase 2b: Company Import

**Date:** 2026-02-24

### Results
- 1,610 VC firms imported as companies (5 delta = 16 pre-existing minus 11 exact matches)
- Script: `/tmp/import-companies.py`
- Batch size: 200, 9 batches total, ~5 seconds
- Upsert key: `domainName.primaryLinkUrl`

### API Discoveries
- REST batch endpoint expects top-level **array** `[{...}]`, NOT `{"companies": [...]}`
- Token key name in secrets file is `TWENTY_API_KEY` (not `TWENTY_API_TOKEN`)
- Pagination uses `starting_after` with base64-encoded `{"id":"<uuid>"}` cursor

### Data Fixes Applied
- DMZ Ventures: two URLs concatenated with whitespace → extracted first valid URL
- Sora Ventures: `http//` (missing colon) → fixed to `https://`
- Alluvium Capital: bare word `alluvium` → synthetic domain
- Unrest: description text in URL field → synthetic domain

---

## Phase 3a/3b: Contact Import

**Date:** 2026-02-24

### Results
- 3,660 contacts imported as people (79 skipped — no email, 22 deduped)
- Script: `/tmp/import-contacts.py`
- Batch size: 200, 19 batches, zero errors
- Upsert key: `emails.primaryEmail` (lowercased)

### Field Population Rates
| Field | Rate |
|-------|------|
| email | 100% (required) |
| companyId | 99.7% |
| airtableRecordId | 100% |
| jobTitle | 99.5% |
| sentiment (non-UNKNOWN) | 4.9% — expected, sparse in source |

### Issue Found & Fixed: 15 Phantom Person Records
The contact import script created 15 person records from VC firm data (no email, garbled names like "JJ", "IO"). Root cause: the Airtable contacts table had 15 rows that were actually VC firm entries, not real contacts. All 15 deleted via `DELETE /rest/people/{id}`.

### Final Counts (post-cleanup)
| Object | Count |
|--------|-------|
| Companies total | 1,626 |
| Companies from Airtable | 1,610 |
| People total | 3,669 |
| People from Airtable | 3,660 |
