# Airtable → Twenty Migration Learnings

## Phase 0a: Database Backup

**Date:** 2026-02-23

### Findings
- Twenty database lives on local gcp-postgres container (port 5432), NOT Cloud SQL proxy
- `PG_DATABASE_URL` in twenty-server env points to `127.0.0.1:5433` (Cloud SQL proxy) but proxy is not running
- Actual live data is in `gcp-postgres` container, database `twenty`, user `twenty`
- Workspace schema: `workspace_7c71byth02wcnyyadkrvgxz0w`
- `pg_dump` is not installed locally — must use `docker exec gcp-postgres pg_dump`
- Backup: `.cache/twenty-backup-20260223_180831.sql.gz` (124K)

### Pre-migration record counts
| Object | Count |
|--------|-------|
| Companies | 24 |
| People | 37 |
| Tasks | 0 |
| Notes | 0 |
| Opportunities | 24 |

### Key discovery
- Twenty server uses `network_mode: host` — connects to 127.0.0.1 directly
- Cloud SQL proxy appears to be the intended production setup but is currently offline
- The local PostgreSQL is serving as the actual database
