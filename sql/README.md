# HTTP Scanner Database

## Overview

This directory contains the database schema and migrations for the HTTP Scanner application. The application uses Cloudflare D1, which is a serverless SQL database built on SQLite.

## Database Structure

The database follows a single-table design for the MVP:

### `reports` Table

| Column          | Type    | Constraints                                     | Description                                   |
|-----------------|---------|------------------------------------------------|-----------------------------------------------|
| hash            | TEXT    | PRIMARY KEY, UNIQUE, NOT NULL                  | 32‑character hex ID                           |
| url             | TEXT    | NOT NULL                                       | Fully normalized URL that was scanned         |
| created_at      | INTEGER | NOT NULL, DEFAULT (current timestamp)          | Unix epoch seconds                            |
| score           | INTEGER | NOT NULL, CHECK(score BETWEEN 0 AND 100)       | Aggregate security score                      |
| headers         | TEXT    | NOT NULL                                       | JSON string of all response headers           |
| deleteToken     | TEXT    | NOT NULL, CHECK(length(deleteToken) = 32)      | 32‑character hex token for deletion           |
| share_image_key | TEXT    | UNIQUE                                         | KV/R2 object key for the PNG share graphic    |

### Indices

- `idx_reports_created`: For reverse-chronological queries (dashboard, cleanup)
- `idx_reports_url_created`: For rate-limit lookup of the latest scan per URL

## Working with the Database

### Local Development

To execute SQL commands on the local development database:

```bash
npx wrangler d1 execute http_scanner_db --local --command "YOUR SQL COMMAND"
```

### Production

To execute SQL commands on the production database:

```bash
npx wrangler d1 execute http_scanner_db --remote --command "YOUR SQL COMMAND"
```

### Migrations

Migrations are stored in the `sql/migrations` directory. To apply migrations:

```bash
# Local development
npx wrangler d1 migrations apply http_scanner_db

# Production
npx wrangler d1 migrations apply http_scanner_db --remote
```

## Implementation Notes

- Apply consistent URL normalization (lower-case host, strip default ports, unify trailing slashes) before inserting rows to enable reliable 1-scan-per-domain checks.
- For future scale (millions of rows), consider yearly partitioning into separate D1 databases or archiving old rows to KV/R2.
- Access control is implemented in Cloudflare Worker logic since SQLite/D1 does not support native row-level security.

## Automatic scan groups and history (0002)

Requires Node 22.18+ (backfill imports the same TypeScript identity helper as the Worker).
The pinned `tldts` dependency includes private PSL suffixes. When upgrading its list,
plan a full key recomputation rather than mixing grouping definitions.

Rollout order (production deployment is a separate authorized action):

1. Apply `0002_scan_history.sql` using D1 migrations. Columns are nullable so the old
   Worker remains compatible. Existing scoring versions must stay NULL.
2. Deploy the new Worker: new writes populate hostname/project/version. Until every
   legacy row is backfilled, the grouped API deliberately returns 503, not partial
   counts. Reports and raw `/api/reports` remain available during this short window.
3. Run `node scripts/backfill-scan-groups.mjs --remote`. The command updates batches
   of 100, is restartable, and selects only rows missing keys. New Worker writes
   already have keys. Do not backfill while an old writer is still receiving traffic.
4. Verify its final missing-key count is zero, then smoke-test group expansion and
   history. Repeat the backfill if an older writer was active during rollout.

Local rehearsal:

```sh
npx wrangler d1 migrations apply http_scanner_db --local
node scripts/backfill-scan-groups.mjs --local
```

Use `--persist-to /tmp/scan-history-state` on both commands for isolated test data.
History is public and never includes deletion tokens. Project and host scores are
not averaged. Future changes to scoring rules/weights must bump
`CURRENT_SCORING_VERSION` in `shared/scanHistory.ts`.

## Staging

URL: https://http-scanner-staging.dev-academy.workers.dev

`wrangler.staging.jsonc` deploys a separate Worker, D1 database
(`http_scanner_staging_db`) and R2 bucket (`http-scanner-staging-images`).
It does not inherit production bindings or secrets. No production data is copied.
The dedicated entry point adds `noindex, nofollow`, disallows crawlers, and blocks
contact submissions. Both server and browser production analytics are disabled.

```sh
npx wrangler d1 migrations apply http_scanner_staging_db --remote --config wrangler.staging.jsonc
npm run deploy:staging
```

Always use `npm run deploy:staging` so the browser build excludes production
analytics. `npm run deploy` continues to target production. Staging is publicly
accessible; robots directives are not authentication. Test scans persist in the
staging database and may be removed using their ordinary report deletion tokens.

### Representative production seed

`node scripts/seed-staging.mjs` reads only public report fields from production
and imports a representative subset into the fixed staging database. Run only
with authorization to expose production-derived report contents on public staging.
It selects frequently scanned URLs, score variation, recent scans, and projects
with multiple hosts/URLs. Full histories of selected URLs are retained.
Deterministic staging-only hashes make reruns idempotent; existing staging rows
are preserved. Deletion tokens are regenerated. Leads and R2 images are not copied.
Historical scoring versions remain NULL in storage; following user confirmation
that rules did not change, the UI resolves them to the fixed 2026-11-16 baseline. Temporary SQL is removed after execution.
