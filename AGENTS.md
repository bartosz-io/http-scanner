# Repository Guidelines

## Project Structure & Module Organization
- `src/` contains the Astro frontend. Pages live in `pages/`, layouts in `layouts/`, and header guides in `content/`. React 19 provides interactive islands in `components/islands/`. Reusable hooks and frontend helpers live in `hooks/` and `lib/`.
- `worker/` contains the Hono API. `entities/` and `usecases/` hold domain models and application logic, `interfaces/` defines application ports, and `routes/` and `impl/` contain HTTP handling, infrastructure adapters, and dependency wiring.
- Keep storage and other platform APIs behind ports. Inject route dependencies at the Worker entry point and select concrete D1, R2, email, and asset adapters in `worker/impl/factories/DependencyFactory.ts`. Keep new domain types in the Worker and put contracts and helpers used by both the frontend and Worker in `shared/`.
- `sql/migrations/` contains D1 schema changes. Keep SQL access in repository adapters. See `sql/README.md` for migration and backfill procedures.
- `public/` stores static assets; production artifacts land in `dist/` and should not be edited manually.
- Root configuration includes `astro.config.mjs`, `vitest.config.ts`, `eslint.config.js`, `tsconfig.*.json`, `wrangler.jsonc` (production), and `wrangler.staging.jsonc` (staging).

## Build, Test, and Development Commands
- `npm run dev`: start Astro. Run `npm run dev:worker` alongside it for API, share, and report routes.
- `npm run dev:worker`: start the Worker on port 8787 with local bindings. Run `npm run build` first when testing the Worker with built assets.
- `npm run check`: run Astro and TypeScript checks. `npm run build` runs these checks and generates the static site in `dist/`.
- `npm test`: run Vitest. `npm run lint`: run ESLint.
- `npm run deploy:dry`: build and validate the Wrangler bundle without deploying.
- `npm run deploy`: build and deploy to production. `npm run deploy:staging`: build and deploy to staging with production browser analytics disabled.
- `npm run cf-typegen`: regenerate `worker-configuration.d.ts` after changing the bindings in `wrangler.jsonc`.

## Coding Style & Naming Conventions
- TypeScript, ES modules, and React FCs are standard; prefer PascalCase for components, camelCase for hooks/utilities, and UPPER_SNAKE_CASE for constants.
- Honor the existing 2-space indentation, trailing semicolons, and single quotes. Run `npm run lint` before committing and address violations instead of disabling rules.
- Favor Tailwind utility classes for styling and compose variants with helpers in `src/components/ui/`. Keep shared design tokens centralized to avoid inline duplication.

## Testing Guidelines
- Add targeted unit or integration coverage for new features. Put `*.test.ts` or `*.test.tsx` files alongside the code in `src/`, `shared/`, or `worker/`, or use `worker/__tests__/` for Worker integration tests.
- Before submitting code changes, run `npm test`, `npm run lint`, and `npm run build`.
- Document manual verification steps in pull requests, especially when touching Worker routes, migrations, or Cloudflare bindings.

## Commit & Pull Request Guidelines
- Follow the Conventional Commit style shown in history (`feat:`, `refactor:`, `fix:`) with concise present-tense summaries.
- Keep commits focused and mention any UI, schema, or configuration changes that require coordinated deployment.
- Pull requests should describe intent, list manual checks, link issues, and include screenshots for UI-impacting updates.
- Call out required Wrangler secrets, environment variables, or migration commands in the PR body.

## Cloudflare & Data Tips
- Apply local migrations with `npx wrangler d1 migrations apply http_scanner_db --local`. Use the matching Wrangler config and database for remote migrations.
- Follow the rollout order in `sql/README.md` when deploying schema changes, including the backfill and smoke tests for scan history. Confirm remote migrations ran on the intended database.
- Store non-committed secrets with `wrangler secret put` and avoid hardcoding credentials in Worker modules.
