import { execFileSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { mkdtempSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { getScanIdentity } from '../shared/scanIdentity.ts';

// Public production-derived seed explicitly authorized by the user.
// Production is SELECT-only. Never read deletion tokens, leads or image objects.
const staging = JSON.parse(readFileSync('wrangler.staging.jsonc', 'utf8'));
if (staging.d1_databases[0].database_id !== '82dbc488-d71a-42e9-bd4d-525696821bd2') throw new Error('Unexpected staging database');
const quote = value => `'${String(value).replaceAll("'", "''")}'`;
function queryProduction(sql) {
  if (!sql.startsWith('SELECT ')) throw new Error('Production reads only');
  const output = execFileSync('node', ['node_modules/wrangler/bin/wrangler.js', 'd1', 'execute', 'http_scanner_db', '--remote', '--config', 'wrangler.jsonc', '--command', sql, '--json'], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
  const result = JSON.parse(output);
  if (result.some(item => !item.success)) throw new Error('Source read failed');
  return result[0].results;
}
const summaries = queryProduction('SELECT url, COUNT(*) AS scans, MAX(created_at) AS latest, MAX(score)-MIN(score) AS spread FROM reports GROUP BY url ORDER BY url');
const selected = new Set();
const choose = rows => rows.forEach(row => selected.add(row.url));
choose([...summaries].sort((a,b) => b.scans-a.scans).slice(0,15));
choose([...summaries].sort((a,b) => b.spread-a.spread).slice(0,10));
choose([...summaries].sort((a,b) => b.latest-a.latest).slice(0,15));
const projects = new Map();
for (const row of summaries) {
  const { projectKey, hostname } = getScanIdentity(row.url);
  if (!projects.has(projectKey)) projects.set(projectKey, { rows: [], hosts: new Set() });
  const group = projects.get(projectKey); group.rows.push(row); group.hosts.add(hostname);
}
for (const group of [...projects.values()].sort((a,b) => b.hosts.size-a.hosts.size || b.rows.length-a.rows.length).slice(0,8)) choose(group.rows.slice(0,8));
const reports = [];
const urls = [...selected];
for (let offset=0; offset<urls.length; offset+=15) {
  reports.push(...queryProduction(`SELECT hash,url,created_at,score,headers FROM reports WHERE url IN (${urls.slice(offset,offset+15).map(quote).join(',')}) ORDER BY url,created_at,hash`));
}
const directory = mkdtempSync(join(tmpdir(), 'scanner-seed-'));
try {
  const statements = reports.map(row => {
    const { hostname, projectKey } = getScanIdentity(row.url);
    const hash = createHash('sha256').update(`production-seed-v1:${row.hash}`).digest('hex').slice(0,32);
    const token = randomBytes(16).toString('hex');
    return `INSERT OR IGNORE INTO reports(hash,url,created_at,score,headers,deleteToken,share_image_key,hostname,project_key,scoring_version) VALUES(${[hash,row.url,row.created_at,row.score,row.headers,token].map(quote).join(',')},NULL,${quote(hostname)},${quote(projectKey)},NULL);`;
  });
  const file = join(directory,'seed.sql');
  writeFileSync(file, statements.join('\n'), { mode: 0o600 });
  execFileSync('node', ['node_modules/wrangler/bin/wrangler.js', 'd1', 'execute', 'http_scanner_staging_db', '--remote', '--config', 'wrangler.staging.jsonc', '--file', file, '--yes'], { stdio: 'inherit' });
  console.log(JSON.stringify({ reports: reports.length, urls: selected.size, projects: new Set(reports.map(row => getScanIdentity(row.url).projectKey)).size }));
} finally { rmSync(directory, { recursive: true, force: true }); }
