# Deployment

## Environments

| Environment | Host | Ports | Branch | Notes |
|-------------|------|-------|--------|-------|
| Development | localhost | 3001 (front), 3002 (server) | feature/* | `yarn start` |
| Production | localhost (systemd, when stable) | 3001, 3002 | feature/vc-crm | Deferred until entities stable |

## Build & Run

### Development
```bash
# Start everything (frontend + backend + worker)
yarn start

# Individual services
npx nx start twenty-front      # Frontend dev server (port 3001)
npx nx start twenty-server     # Backend server (port 3002)
npx nx run twenty-server:worker  # Background worker
```

### Build
```bash
# Build order matters: shared first
npx nx build twenty-shared
npx nx build twenty-front
npx nx build twenty-server
```

### Database Reset
```bash
npx nx database:reset twenty-server                    # Full reset (dev)
npx nx run twenty-server:database:init:prod            # Init (prod)
npx nx run twenty-server:database:migrate:prod         # Migrations only (prod)
```

## Infrastructure

### Database (oci-db Docker stack)
- **PostgreSQL 16** — port 5432 (127.0.0.1 only)
- **Redis 7** — port 6379 (127.0.0.1 only)
- Managed by `~/workspace/oci-db/docker-compose.yml`
- Twenty has its own segregated database and user (see `docs/DATABASE.md`)

### Application (native Node, not Docker)
Twenty runs from source via Node 22, not in containers:
```
~/workspace/twentyone/
├── packages/twenty-front/     → port 3001
├── packages/twenty-server/    → port 3002
└── (worker runs in same process)
```

## Secrets & Environment Variables

| Variable | Location | Purpose |
|----------|----------|---------|
| `PG_DATABASE_URL` | `packages/twenty-server/.env` | PostgreSQL connection |
| `REDIS_URL` | `packages/twenty-server/.env` | Redis connection |
| `APP_SECRET` | `packages/twenty-server/.env` | JWT signing key |
| DB credentials | `~/.secrets/twenty.env` | Canonical credential store |

**Never commit `.env` files or secrets.**

## Port Registry

| Port | Service | Notes |
|------|---------|-------|
| 3001 | Twenty Frontend | React dev server |
| 3002 | Twenty Backend | NestJS + GraphQL |
| 5432 | PostgreSQL | Shared oci-db instance |
| 6379 | Redis | Shared oci-db instance |
| 3000 | OpenVSCode Server | **TAKEN** — do not use |

## Production Persistence (deferred)

When entities are stable, create systemd service:

```ini
# /etc/systemd/system/twenty.service
[Unit]
Description=Twenty CRM
After=network.target

[Service]
Type=simple
User=ubuntu
WorkingDirectory=/home/ubuntu/workspace/twentyone
ExecStart=/usr/bin/npm start
Restart=on-failure
Environment=NODE_ENV=production

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl enable twenty.service
sudo systemctl start twenty.service
```

## Rollback

1. `git log --oneline -10` to find the good commit
2. `git checkout <good-commit> -- packages/twenty-server/src/modules/` for entity rollback
3. `npx nx run twenty-server:command workspace:sync-metadata -f` to resync
4. If database schema is broken: `npx nx database:reset twenty-server` (destructive, resets all data)
