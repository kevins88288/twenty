# Roadmap

## Current Status

**Phase:** Entity implementation (Phase 1-2). Branch: `feature/vc-crm`.

## In Progress

- [ ] Phase 0: Environment setup — DB created, .env configured, yarn installing
- [ ] Phase 1: Foundation entities — Firm, FundraiseRound, Person extensions
- [ ] Phase 2: Pipeline entities — FirmEngagement (21-status), Interaction

## Planned

- [ ] Phase 3: Airtable → Twenty data migration (17 VCs, ~16 contacts)
- [ ] Phase 4: PitchMeeting entity + transcript processing (deferred)
- [ ] Systemd persistence (after entities stable)
- [ ] Tailscale route for Twenty UI

## Known Issues

- Port 3000 taken by OpenVSCode Server — backend uses 3002, frontend uses 3001
- Redis shared with other apps (no database isolation within Redis)

## Completed

- [x] Phase 0.1: Git update — branched from upstream/main as `feature/vc-crm`
- [x] Phase 0.2: PostgreSQL database — created segregated `twenty` user + database
- [x] Phase 0.3: .env configuration — DB + Redis credentials configured
- [x] Phase 0.5: Documentation restructure — scaffolding format with Twenty-specific conventions
