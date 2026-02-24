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
