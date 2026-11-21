import { execFileSync } from 'node:child_process';
import { getScanIdentity } from '../shared/scanIdentity.ts';

// Explicit target required. No score versions are inferred for historical reports.
const target = process.argv[2];
if (!['--local', '--remote'].includes(target)) throw new Error('Usage: node scripts/backfill-scan-groups.mjs --local|--remote [--persist-to directory]');
const extra = process.argv.slice(3);
if (extra.length && !(target === '--local' && extra.length === 2 && extra[0] === '--persist-to')) throw new Error('Only --persist-to directory is supported after --local');
const quote = value => `'${value.replaceAll("'", "''")}'`;
function execute(sql) {
  const raw = execFileSync('node', ['node_modules/wrangler/bin/wrangler.js', 'd1', 'execute', 'http_scanner_db', target, ...extra, '--command', sql, '--json'], { encoding: 'utf8', maxBuffer: 4 * 1024 * 1024 });
  const results = JSON.parse(raw);
  if (!Array.isArray(results) || results.some(result => !result.success)) throw new Error('D1 backfill query failed');
  return results[0].results;
}
{
  let processed = 0;
  for (;;) {
    const rows = execute('SELECT hash, url FROM reports WHERE project_key IS NULL OR hostname IS NULL ORDER BY hash LIMIT 100;');
    if (!rows.length) break;
    const updates = rows.map(row => {
      const { hostname, projectKey } = getScanIdentity(row.url);
      return `UPDATE reports SET hostname=${quote(hostname)}, project_key=${quote(projectKey)} WHERE hash=${quote(row.hash)} AND (project_key IS NULL OR hostname IS NULL);`;
    });
    for (let i = 0; i < updates.length; i += 25) {
      execute(updates.slice(i, i + 25).join(' '));
    }
    processed += rows.length;
    console.log(`Processed ${processed} reports`);
  }
  const [{ missing }] = execute('SELECT COUNT(*) AS missing FROM reports WHERE project_key IS NULL OR hostname IS NULL;');
  if (missing !== 0) throw new Error('Backfill incomplete; run again');
  console.log('Backfill complete; no missing grouping keys.');
}
