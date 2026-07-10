# Decision Log

## ADR-0: Migrate VC Pipeline from Airtable to Twenty CRM
**Date:** 2026-02-06
**Status:** accepted
**Decision:** Build custom VC investor tracking entities in self-hosted Twenty CRM fork, replacing Airtable.
**Context:** Airtable limitations: comments not queryable, Notes field requires read-then-append (2 API calls), no proper interaction history, no kanban pipeline view for fundraising status. Twenty provides GraphQL API, custom entities, built-in kanban views, and full CRM platform.
**Options Considered:**
1. Stay on Airtable — limited API, no interaction tracking
2. Build custom app — too much effort for 17 records
3. Twenty CRM fork — full CRM platform, open source, self-hosted, GraphQL API
**Consequences:** Must maintain a fork (currently clean — 0 code changes to upstream). Custom entities are workspace-scoped, so upstream updates shouldn't conflict. Data migration needed from Airtable.

## ADR-1: Separate Database, Shared PostgreSQL Instance
**Date:** 2026-02-06
**Status:** accepted
**Decision:** Create a separate `twenty` database (not schema) in the existing oci-db PostgreSQL instance, with a scoped `twenty` user.
**Context:** Twenty creates multiple internal schemas (core, metadata, workspace_*). Sharing the `alfred` database would require complex cross-schema permissions and risk contamination.
**Consequences:** Complete isolation from alfred/cleardeck data. Simpler permissions. Independent backup/restore. No extra resources (same PostgreSQL process).

## ADR-2: Run from Source, Not Docker
**Date:** 2026-02-06
**Status:** accepted
**Decision:** Run Twenty from source via Node 22 (native), not Docker containers. Use systemd for persistence when stable.
**Context:** Database and Redis already run in Docker (oci-db). Running the app natively simplifies development iteration, debugging, and hot-reload. Docker would add build cache overhead (~5GB+) and complexity.
**Consequences:** Requires Node 22 on host. No container isolation for the app. Faster dev cycle. Uses systemd pattern matching existing server services.

## ADR-3: Documentation Restructure — Scaffolding Format
**Date:** 2026-02-06
**Status:** accepted
**Decision:** Replace `.cursor/rules/` with `docs/` scaffolding format + lean CLAUDE.md. Migrate all Twenty-specific conventions from cursor rules into the new structure.
**Context:** Cursor rules are tool-specific (`.mdc` format). Scaffolding format is tool-agnostic and standardized across all workspace projects. The cursor rules contained valuable Twenty-specific patterns that needed to be preserved.
**Consequences:** Agent team can reference `docs/CONVENTIONS.md` for all coding patterns. `.cursor/rules/` can be deleted. CLAUDE.md stays under 80 lines as entry point.
