# Architecture

## Overview

Twenty is an open-source CRM built as an Nx monorepo. This fork adds custom VC investor tracking entities for fundraising pipeline management.

## Tech Stack

| Layer | Technology | Notes |
|-------|-----------|-------|
| Frontend | React 18, TypeScript, Recoil, Emotion, Vite | Single-page app |
| Backend | NestJS, TypeORM, GraphQL (Yoga) | Code-first GraphQL |
| Database | PostgreSQL 16, Redis 7 | Segregated `twenty` database in shared oci-db instance |
| Worker | BullMQ | Background job processing via Redis |
| Monorepo | Nx workspace, Yarn 4 | Task runner + dependency graph |
| i18n | Lingui | `@lingui/core/macro` for translations |

## Package Structure

```
packages/
├── twenty-front/          # React frontend application
├── twenty-server/         # NestJS backend API
│   └── src/modules/       # Feature modules (including our custom entities)
│       ├── firm/                    # VC Firm entity (custom)
│       ├── fundraise-round/         # FundraiseRound entity (custom)
│       ├── firm-engagement/         # FirmEngagement entity (custom)
│       ├── interaction/             # Interaction entity (custom)
│       ├── person/                  # Person (extended with VC fields)
│       ├── company/                 # Company (reference implementation)
│       └── ...
├── twenty-ui/             # Shared UI components library
├── twenty-shared/         # Common types and utilities
│   └── src/metadata/
│       └── standard-object-ids.ts   # UUID registry for all entities
├── twenty-emails/         # Email templates (React Email)
├── twenty-website/        # Next.js documentation website
├── twenty-zapier/         # Zapier integration
└── twenty-e2e-testing/    # Playwright E2E tests
```

## System Design

```
Browser ──► React Frontend (port 3001)
               │
               ▼
         NestJS Server (port 3002)
           ├── GraphQL API
           ├── REST API
           └── WebSocket
               │
         ┌─────┴─────┐
         ▼           ▼
    PostgreSQL    Redis
    (port 5432)  (port 6379)
         │
    BullMQ Worker
    (background jobs)
```

## Custom Entity Model (VC Tracking)

```
Firm ◄─── Person (currentFirm)
  │           │
  │           │
  ▼           ▼
FirmEngagement ──► FundraiseRound
  │
  ▼
Interaction
```

### Entities

| Entity | Purpose | Key Fields |
|--------|---------|------------|
| **Firm** | VC fund/firm | name, firmEmail, website, stageFocus, sectorFocus, geoFocus, fundSize, checkMin/Max |
| **FundraiseRound** | A fundraising round | name, roundType, targetAmount, status, startDate, closeDate, isCurrent |
| **FirmEngagement** | Firm + Round junction with pipeline status | firm, round, 21-status pipeline, priority, primaryContact |
| **Interaction** | Communication log | person, firmEngagement, channel, direction, date, subject, content, outcome |
| **Person** (extended) | VC contact | +currentFirm, +role, +telegramHandle, +introSource |

### Pipeline Statuses (21)

**Pipeline:** Prospecting → Warm Intro Needed → Warm Intro Sent → Cold Outreach Sent → 1st Meeting Scheduled → 1st Meeting Completed → Partner Meeting → DD → Investment Committee → Term Sheet → Committed

**Special:** Went Cold, Want Lead, On Ice

**Rejection:** Rejected-Generic, Rejected-Valuation, Rejected-Geo, Rejected-Thesis, Rejected-Competitor, Rejected-Post DD, Rejected-Traction, Avoid

## Entity Registration

Every new workspace entity requires changes in these shared files:

| File | What to add |
|------|-------------|
| `twenty-shared/src/metadata/standard-object-ids.ts` | Unique UUID |
| `twenty-server/.../constants/standard-field-ids.ts` | Field UUID block |
| `twenty-server/.../constants/standard-object-icons.ts` | Icon mapping |
| `twenty-server/.../standard-objects/index.ts` | Import + array entry |

Reference implementation: `packages/twenty-server/src/modules/company/standard-objects/company.workspace-entity.ts`

## API

- **GraphQL Playground:** http://localhost:3002/graphql
- **Code-first approach:** Schema generated from TypeScript decorators
- **Authentication:** JWT-based, workspace-scoped
- After schema changes, regenerate types: `npx nx run twenty-front:graphql:generate`
