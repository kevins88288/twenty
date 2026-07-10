# Database

## Connection

### PostgreSQL
Twenty uses a **segregated database** in the shared oci-db PostgreSQL instance.

| Property | Value |
|----------|-------|
| Host | 127.0.0.1 |
| Port | 5432 |
| Database | `twenty` |
| User | `twenty` |
| Credentials | `~/.secrets/twenty.env` |

```bash
# Connect as twenty user
source ~/.secrets/twenty.env && PGPASSWORD=$TWENTY_DB_PASSWORD psql -h 127.0.0.1 -U twenty -d twenty

# Connect as admin (for debugging)
PGPASSWORD=$(cat ~/workspace/oci-db/.secrets/pg_password) psql -h 127.0.0.1 -U admin -d twenty
```

**Security:** The `twenty` user is scoped — CONNECT revoked on `alfred` and `postgres` databases. Cannot access other application data.

### Redis
Shared Redis instance, no database isolation (uses default db 0 alongside other apps).

| Property | Value |
|----------|-------|
| Host | 127.0.0.1 |
| Port | 6379 |
| Auth | Password in `~/workspace/oci-db/.secrets/redis_password` |

## Schema

Twenty manages multiple schemas within the `twenty` database:

| Schema | Purpose |
|--------|---------|
| `core` | Authentication, workspaces, users |
| `metadata` | Object/field definitions, views, workspace config |
| `workspace_*` | Per-workspace data (one schema per workspace) |

Custom entities (Firm, FundraiseRound, FirmEngagement, Interaction) live as tables within the workspace schema, managed by Twenty's metadata sync system.

## Migrations

### Workspace Entity Changes (most common)
After modifying workspace entities (the `*.workspace-entity.ts` files):
```bash
npx nx run twenty-server:command workspace:sync-metadata -f
```
This is NOT a TypeORM migration — it's Twenty's metadata sync that updates the workspace schema based on entity decorators.

### Core/Metadata Schema Changes
For changes to core TypeORM entities (`*.entity.ts` in `database/typeorm/`):
```bash
# Generate migration
npx nx run twenty-server:typeorm migration:generate \
  src/database/typeorm/core/migrations/common/[name] \
  -d src/database/typeorm/core/core.datasource.ts

# Run migrations
npx nx run twenty-server:database:migrate:prod
```

### Full Reset (destructive)
```bash
npx nx database:reset twenty-server
```
This drops and recreates all schemas + seeds. Use only in development.

## Seed Data

The database reset command seeds demo data (demo workspace, sample contacts, etc.). For our VC data, the migration script at `~/workspace/InvestorAirtable/scripts/twenty-migrate.mjs` handles seeding from Airtable.

## Backup & Restore

```bash
# Backup twenty database only
PGPASSWORD=$(cat ~/workspace/oci-db/.secrets/pg_password) pg_dump \
  -h 127.0.0.1 -U admin -d twenty -Fc \
  > ~/workspace/oci-db/backups/twenty_$(date +%Y%m%d_%H%M%S).dump

# Restore
PGPASSWORD=$(cat ~/workspace/oci-db/.secrets/pg_password) pg_restore \
  -h 127.0.0.1 -U admin -d twenty --clean \
  ~/workspace/oci-db/backups/twenty_YYYYMMDD_HHMMSS.dump
```

The existing oci-db daily backup (4 AM cron) backs up the `alfred` database. Add a separate line for `twenty` if persistence matters.
