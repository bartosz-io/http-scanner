import { formatScore } from '@shared/formatScore';
import type { HistoryPage, ScanPoint } from '@shared/scanHistory';
import { HISTORY_PAGE_SIZE, scoreDelta, trendLabel } from '@shared/scanHistory';
import { useScanPage } from '@/hooks/useScanPage';
import { Button } from '@/components/ui/button';

function trendColor(point: ScanPoint): string {
  const delta = scoreDelta(point.score, point.scoring_version, point.previous_score, point.previous_version);
  if (delta !== null && delta > 0) return 'text-emerald-700 dark:text-emerald-400';
  if (delta !== null && delta < 0) return 'text-rose-700 dark:text-rose-400';
  return 'text-muted-foreground';
}

function HistoryChart({ points, hash }: { points: ScanPoint[]; hash: string }) {
  const ordered = [...points].reverse();
  const start = ordered[0].created_at;
  const end = ordered[ordered.length - 1].created_at;
  const x = (point: ScanPoint) => end === start ? 300 : 40 + (point.created_at - start) / (end - start) * 520;
  const ticks = end === start ? [start] : [start, (start + end) / 2, end];
  const y = (point: ScanPoint) => 180 - point.score * 1.5;
  return <svg viewBox="0 0 600 240" role="img" aria-label="Score history from 0 to 100. Exact values and dates are listed below." className="w-full max-h-64">
    {[0, 50, 100].map(score => <g key={score}><line x1="40" x2="560" y1={180 - score * 1.5} y2={180 - score * 1.5} stroke="currentColor" opacity="0.15" /><text x="5" y={184 - score * 1.5} fontSize="12" fill="currentColor">{score}</text></g>)}
    {ticks.map((timestamp, index) => {
      const position = end === start ? 300 : 40 + (timestamp - start) / (end - start) * 520;
      const date = new Date(timestamp * 1000);
      return <g key={timestamp} data-time-tick={timestamp}>
        <line x1={position} x2={position} y1="180" y2="186" stroke="currentColor" opacity="0.4" />
        <text x={position} y="204" fontSize="11" fill="currentColor" textAnchor={ticks.length === 1 ? 'middle' : index === 0 ? 'start' : index === ticks.length - 1 ? 'end' : 'middle'}>
          <tspan x={position}>{date.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' })}</tspan>
          <tspan x={position} dy="16">{date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}</tspan>
        </text>
      </g>;
    })}
    {ordered.map((point, index) => {
      const previous = ordered[index - 1];
      return <g key={point.hash}>
        {previous && <line x1={x(previous)} y1={y(previous)} x2={x(point)} y2={y(point)} stroke="currentColor" strokeWidth="2" />}
        <circle cx={x(point)} cy={y(point)} r={point.hash === hash ? 6 : 4} fill="currentColor"><title>{new Date(point.created_at * 1000).toLocaleString()}: {formatScore(point.score)}/100</title></circle>
      </g>;
    })}
  </svg>;
}
export function ScanHistory({ hash }: { hash: string }) {
  const { page, error, loading, load, retry } = useScanPage<ScanPoint, HistoryPage>(`/api/report/${hash}/history?limit=${HISTORY_PAGE_SIZE}`);
  return <ScanHistoryContent hash={hash} state={{ page, error, loading, load, retry }} />;
}
export function ScanHistoryContent({ hash, state }: { hash: string; state: ReturnType<typeof useScanPage<ScanPoint, HistoryPage>> }) {
  const { page, error, loading, load, retry } = state;
  return <section data-tour={page ? "history" : undefined} aria-label="Scan history" className="rounded-xl border p-4 sm:p-6 space-y-4" aria-busy={loading}>
    <h2 className="text-xl font-semibold">Scan history</h2>
    <p className="text-sm text-muted-foreground">All scans of this URL, regardless of who submitted them.</p>
    {page && <>
      <p>Viewed report: <strong>{formatScore(page.current.score)}/100</strong> · {new Date(page.current.created_at * 1000).toLocaleString()} · {trendLabel(page.current)}</p>
      {!page.items.some(point => point.hash === hash) && <p className="text-sm">This report is outside the displayed date range. Load older scans to reach it.</p>}
      {page.items.length > 0 && <>
        <p className="text-sm text-muted-foreground">Displayed: {new Date(page.items[page.items.length - 1].created_at * 1000).toLocaleString()} – {new Date(page.items[0].created_at * 1000).toLocaleString()}. Lines connect recorded scores over time. Changes to scoring rules may affect comparisons.</p>
        <HistoryChart points={page.items} hash={hash} />
        <details className="group rounded-lg border">
          <summary className="cursor-pointer rounded-lg px-4 py-3 text-sm font-medium hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-primary">
            Scan list <span className="ml-2 font-normal text-muted-foreground">{page.items.length}{page.current.total_scans ? ` of ${page.current.total_scans}` : ''} scans</span>
          </summary>
          <div className="border-t px-4">
        <ul className="divide-y">{page.items.map(point => <li key={point.hash} className="flex flex-col gap-1 py-3 sm:flex-row sm:justify-between">
          <a aria-current={point.hash === hash ? 'page' : undefined} href={`/report/${point.hash}`} className="underline text-primary">{new Date(point.created_at * 1000).toLocaleString()} · {formatScore(point.score)}/100{point.hash === hash ? ' · Viewed report' : ''}</a>
          <span className={`text-sm font-medium ${trendColor(point)}`}>{trendLabel(point)}</span>
        </li>)}</ul>
        {page.next && !error && <Button className="my-3" variant="secondary" disabled={loading} onClick={() => void load(page.next)}>Load older scans</Button>}
          </div>
        </details>
      </>}
    </>}
    {loading && <p role="status">Loading history…</p>}
    {error && <div role="alert">Unable to load history. Your report is still available. <Button variant="outline" size="sm" onClick={() => void retry()}>Retry</Button></div>}
  </section>;
}
