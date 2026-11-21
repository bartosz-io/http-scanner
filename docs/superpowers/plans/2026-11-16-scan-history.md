# Scan hierarchy and history Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement task-by-task.

**Goal:** Public automatic project → host → URL lists and comparable score history.
**Architecture:** Store canonical grouping keys on reports; read bounded summaries through a dedicated repository and API. React lazily loads each hierarchy level and history independently.
**Tech Stack:** D1, Hono, React, TypeScript, pinned tldts PSL parser, Vitest.
**Spec:** docs/superpowers/specs/2026-11-16-scan-history-design.md

## Global Constraints
- All users share history; no project ownership or aggregate project scores.
- Preserve report links and existing raw reports API.
- Latest 30 history points initially; pagination and deterministic ties.
- Unknown or different score versions are not comparable.
- No production deployment.

## Review Focus
- Private hosting suffixes must isolate unrelated tenants (task 1).
- Equal timestamps must not lose pagination entries (task 2).
- Deletion must remove empty groups (task 2).
- Old report must retain its own predecessor and summary (task 3).
- Late responses after navigation/refresh must not overwrite current data (task 3).

### Task 1: Identity and persistence
Files: shared/scanIdentity.ts, shared/scanHistory.ts, sql/migrations/0002_scan_history.sql, worker/impl/repositories/D1ReportRepository.ts, scripts/backfill-scan-groups.mjs.
Interfaces: getScanIdentity(url): {hostname, projectKey}; CURRENT_SCORING_VERSION; shared summary and page contracts.
- [x] Write tests for co.uk, private suffixes, IDN, terminal dot, IP and score comparison.
- [x] Run tests and observe failure, implement identity and migration, run green.
- [x] Persist keys and version on new scans; provide bounded resumable local/remote backfill command and rollout documentation.

### Task 2: Grouped read API
Files: worker/interfaces/repositories/ScanHistoryRepository.ts, worker/impl/repositories/D1ScanHistoryRepository.ts, worker/usecases/FetchScanHistoryUseCase.ts, worker/routes/scanHistoryRoute.ts, worker/index.ts.
Interfaces: GET /api/scan-groups?project=&hostname=&cursor=&limit=; GET /api/report/:hash/history?cursor=&limit=.
- [x] Write real SQLite tests for grouping counts, version deltas, timestamp ties, history predecessor, deletion and pagination; run red.
- [x] Implement bounded SQL summaries, scoped validated cursors, explicit public projections, use case and route validation; run green.
- [x] Test malformed cursors, hash validation, not-found and history payload without tokens.

### Task 3: Hierarchy and history UI
Files: src/hooks/useScanPage.ts, src/components/ScanGroups.tsx, src/components/report/ScanHistory.tsx, src/components/islands/{RecentScansIsland,ReportsIsland}.tsx, src/components/report/ReportView.tsx.
Interfaces: consumes task 2 pages; ScanGroups(limit), ScanHistory(hash).
- [x] Write interaction tests for lazy expansion, retries, one scan, old report and comparison labels; run red.
- [x] Implement expandable accessible lists and paginated timestamp chart/table with current report highlight; run green.
- [x] Integrate both list surfaces and security report view, preserving report display on history error.

### Task 4: Verify and review
- [x] Apply migrations locally in isolated test state, exercise backfill and inspect query plans.
- [x] Run npm test, npm run lint, npm run build and review full diff.
- [x] Record results and rollout steps; leave changes on codex/scan-history for review.

## Execution ledger
- Approved design; implementation proceeds inline under existing authorization.
- Workspace: clean checkout except design document; created codex/scan-history branch in place to keep changes available in the user's workspace.

## Final verification
- Baseline: 40 files / 235 tests passed.
- Final: 44 files / 256 tests passed; production build passed (51 pages).
- Lint: zero errors, six existing warnings in unchanged files.
- Isolated local D1 migrations 0000–0002 applied successfully.
- Backfilled a synthetic legacy report; missing grouping keys verified zero.
- Browser smoke test: expand project, expand host, open URL report, inspect history.
- Mobile-specific viewport inspection and remote deployment were not performed.
- Independent review found remote backfill CLI mode, retry cursor, and excessive
  per-URL queries; all corrected. Added retry regression test and combined SQL.
- No migration or backfill was run against production. No secrets/bindings changed.
- Ruling: keep the implementation as uncommitted changes on codex/scan-history for
  user review; no push, merge or deployment requested.
