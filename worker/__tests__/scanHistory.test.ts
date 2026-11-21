/// <reference types="node" />
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { beforeEach, expect, it } from 'vitest';
import { D1ReportRepository } from '../impl/repositories/D1ReportRepository';
import { Report } from '../entities/Report';
import { CURRENT_SCORING_VERSION } from '../../shared/scanHistory';
import { D1ScanHistoryRepository } from '../impl/repositories/D1ScanHistoryRepository';
let db: DatabaseSync;
let repo: D1ScanHistoryRepository;
let database: D1Database;
beforeEach(() => {
  db = new DatabaseSync(':memory:');
  db.exec(readFileSync('sql/migrations/0000_initial_schema.sql', 'utf8'));
  db.exec(readFileSync('sql/migrations/0002_scan_history.sql', 'utf8'));
  const adapter = { prepare(sql: string) { const stmt = db.prepare(sql); return { bind(...args: (string | number)[]) { return { run: async () => ({ success: true, meta: stmt.run(...args) }), all: async () => ({ success: true, results: stmt.all(...args) }), first: async () => stmt.get(...args) ?? null }; } }; } };
  database = adapter as unknown as D1Database;
  repo = new D1ScanHistoryRepository(database);
});
function add(hash: string, url = 'https://app.example.com/a', score = 30, version: string | null = 'v1', time = 100) {
  db.prepare(`INSERT INTO reports(hash,url,score,created_at,headers,deleteToken,hostname,project_key,scoring_version) VALUES(?,?,?,?, '[]', ?, 'app.example.com', 'example.com', ?)`).run(hash, url, score, time, 'x'.repeat(32), version);
}
it('groups before pagination and counts distinct URLs', async () => {
  add('a'); add('b'); add('c', 'https://app.example.com/b');
  const projects = await repo.groups({ limit: 1 });
  expect(projects.items).toEqual([expect.objectContaining({ key: 'example.com', scan_count: 3, url_count: 2, host_count: 1 })]);
  const page = await repo.groups({ project: 'example.com', hostname: 'app.example.com', limit: 1 });
  expect(page.items[0].latest?.hash).toBe('b');
  expect(page.next).toBeTruthy();
  const next = await repo.groups({ project: 'example.com', hostname: 'app.example.com', limit: 1, cursor: page.next });
  expect(next.items[0].key).toBe('https://app.example.com/b');
  expect(next.next).toBeUndefined();
});
it('keeps current report and predecessor independent of latest history page', async () => {
  add('a', undefined, 0); add('b', undefined, 40); add('c', undefined, 70, null);
  const page = await repo.history('b', 1);
  expect(page?.current).toMatchObject({ hash: 'b', previous_score: 0, previous_version: 'v1' });
  expect(page?.items[0]).toMatchObject({ hash: 'c', previous_score: 40, scoring_version: null });
  expect(JSON.stringify(page)).not.toContain('deleteToken');
  const next = await repo.history('b', 1, page?.next);
  expect(next?.items[0].hash).toBe('b');
});
it('removes empty groups after deletion and rejects cross-scope cursors', async () => {
  add('a'); add('b', 'https://app.example.com/b');
  const page = await repo.groups({ project: 'example.com', hostname: 'app.example.com', limit: 1 });
  await expect(repo.groups({ limit: 1, cursor: page.next })).rejects.toThrow('INVALID_PARAMETERS');
  db.exec('DELETE FROM reports');
  expect((await repo.groups({ limit: 10 })).items).toEqual([]);
  expect(await repo.history('missing', 30)).toBeNull();
});
it('does not silently omit reports awaiting backfill', async () => {
  add('a'); db.exec('UPDATE reports SET project_key = NULL');
  await expect(repo.groups({ limit: 10 })).rejects.toThrow('GROUPS_NOT_READY');
});

it('persists canonical identity and current scoring version for new scans', async () => {
  await new D1ReportRepository(database).save(Report.create({ hash: 'saved', url: 'https://www.example.co.uk', created_at: 100, score: 40, headers: [], deleteToken: 'a'.repeat(32), share_image_key: null }));
  expect(db.prepare('SELECT hostname, project_key, scoring_version FROM reports').get()).toMatchObject({ hostname: 'www.example.co.uk', project_key: 'example.co.uk', scoring_version: CURRENT_SCORING_VERSION });
});
it('uses the URL history index', () => {
  const plan = db.prepare('EXPLAIN QUERY PLAN SELECT hash FROM reports WHERE url = ? ORDER BY created_at DESC, hash DESC LIMIT 30').all('https://app.example.com');
  expect(JSON.stringify(plan)).toContain('idx_reports_history');
});
it('counts the viewed scan position independently of page and newer reports', async () => {
  add('a'); add('b'); add('c');
  const history = await repo.history('b', 1);
  expect(history?.current).toMatchObject({ scan_number: 2, total_scans: 3 });
});
