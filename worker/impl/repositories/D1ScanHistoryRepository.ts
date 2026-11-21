import type { GroupQuery, HistoryPage, ScanGroup, ScanPage, ScanPoint } from '../../../shared/scanHistory';
import type { ScanHistoryRepository } from '../../interfaces/repositories/ScanHistoryRepository';

interface Cursor { scope: string; time: number; key: string }
function decode(value: string | undefined, scope: string): Cursor | undefined {
  if (!value) return;
  try {
    const parsed = JSON.parse(decodeURIComponent(atob(value))) as Cursor;
    if (parsed.scope !== scope || !Number.isSafeInteger(parsed.time) || typeof parsed.key !== 'string') throw new Error();
    return parsed;
  } catch { throw new Error('INVALID_PARAMETERS'); }
}
function nextCursor(scope: string, time: number, key: string): string {
  return btoa(encodeURIComponent(JSON.stringify({ scope, time, key })));
}
const points = `SELECT hash, url, created_at, score, scoring_version,
  ROW_NUMBER() OVER (ORDER BY created_at, hash) AS scan_number,
  COUNT(*) OVER () AS total_scans,
  LAG(score) OVER (ORDER BY created_at, hash) AS previous_score,
  LAG(scoring_version) OVER (ORDER BY created_at, hash) AS previous_version
  FROM reports WHERE url = ?`;

export class D1ScanHistoryRepository implements ScanHistoryRepository {
  constructor(private readonly db: D1Database) {}

  async groups(query: GroupQuery): Promise<ScanPage<ScanGroup>> {
    const { project, hostname, limit } = query;
    const scope = JSON.stringify(['groups', project ?? null, hostname ?? null]);
    const cursor = decode(query.cursor, scope);
    const missing = await this.db.prepare('SELECT hash FROM reports WHERE project_key IS NULL OR hostname IS NULL LIMIT 1').bind().first();
    if (missing) throw new Error('GROUPS_NOT_READY');
    const level = hostname ? 'url' : project ? 'hostname' : 'project_key';
    const filters = hostname ? 'project_key = ? AND hostname = ?' : project ? 'project_key = ?' : '1 = 1';
    const params: (string | number)[] = hostname ? [project!, hostname] : project ? [project] : [];
    const grouping = `SELECT ${level} AS key, MAX(created_at) AS created_at,
      COUNT(*) AS scan_count, COUNT(DISTINCT url) AS url_count, COUNT(DISTINCT hostname) AS host_count
      FROM reports WHERE ${filters} GROUP BY ${level}`;
    const after = cursor ? 'WHERE (created_at < ? OR (created_at = ? AND key > ?))' : '';
    if (cursor) params.push(cursor.time, cursor.time, cursor.key);
    params.push(limit + 1);
    const rows = await this.db.prepare(`WITH groups AS (${grouping}) SELECT * FROM groups ${after} ORDER BY created_at DESC, key ASC LIMIT ?`).bind(...params).all<ScanGroup>();
    if (!rows.success) throw new Error('DATABASE_ERROR');
    const items = rows.results.slice(0, limit);
    if (hostname && items.length) {
      const latestRows = await this.db.prepare(`WITH ranked AS (
        SELECT hash, url, created_at, score, scoring_version,
          LAG(score) OVER (PARTITION BY url ORDER BY created_at, hash) AS previous_score,
          LAG(scoring_version) OVER (PARTITION BY url ORDER BY created_at, hash) AS previous_version,
          ROW_NUMBER() OVER (PARTITION BY url ORDER BY created_at DESC, hash DESC) AS position
        FROM reports WHERE url IN (${items.map(() => '?').join(',')})
      ) SELECT hash, url, created_at, score, scoring_version, previous_score, previous_version
        FROM ranked WHERE position = 1`).bind(...items.map(item => item.key)).all<ScanPoint>();
      if (!latestRows.success) throw new Error('DATABASE_ERROR');
      const latestByUrl = new Map(latestRows.results.map(point => [point.url, point]));
      for (const item of items) item.latest = latestByUrl.get(item.key);
    }
    const last = items.at(-1);
    return { items, ...(rows.results.length > limit && last ? { next: nextCursor(scope, last.created_at, last.key) } : {}) };
  }

  async history(hash: string, limit: number, cursorValue?: string): Promise<HistoryPage | null> {
    const scope = JSON.stringify(['history', hash]);
    const cursor = decode(cursorValue, scope);
    const report = await this.db.prepare('SELECT url FROM reports WHERE hash = ?').bind(hash).first<{ url: string }>();
    if (!report) return null;
    const current = await this.db.prepare(`WITH points AS (${points}) SELECT * FROM points WHERE hash = ?`).bind(report.url, hash).first<ScanPoint>();
    if (!current) return null;
    const params: (string | number)[] = [report.url];
    const after = cursor ? 'WHERE created_at < ? OR (created_at = ? AND hash < ?)' : '';
    if (cursor) params.push(cursor.time, cursor.time, cursor.key);
    params.push(limit + 1);
    const result = await this.db.prepare(`WITH points AS (${points}) SELECT * FROM points ${after} ORDER BY created_at DESC, hash DESC LIMIT ?`).bind(...params).all<ScanPoint>();
    if (!result.success) throw new Error('DATABASE_ERROR');
    const items = result.results.slice(0, limit);
    const last = items.at(-1);
    return { current, items, ...(result.results.length > limit && last ? { next: nextCursor(scope, last.created_at, last.hash) } : {}) };
  }
}
