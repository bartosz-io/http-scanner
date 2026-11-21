import { useId, useState } from 'react';
import { ArrowUpRight, ChevronRight, Folder, Globe2, RefreshCw } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import type { ScanGroup } from '@shared/scanHistory';
import { scoreDelta, trendLabel } from '@shared/scanHistory';
import { formatScore } from '@shared/formatScore';
import { useScanPage } from '@/hooks/useScanPage';
import { Button } from '@/components/ui/button';

function countLabel(count: number, noun: string) {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}
function urlLabel(url: string) {
  try {
    const parsed = new URL(url);
    return { path: `${parsed.pathname}${parsed.search}`, protocol: parsed.protocol.replace(':', '').toUpperCase() + (parsed.port ? ` :${parsed.port}` : '') };
  } catch { return { path: url, protocol: 'URL' }; }
}
function GroupRow({ group, project, hostname }: { group: ScanGroup; project?: string; hostname?: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const latest = group.latest;
  const isUrl = Boolean(hostname && latest);
  const isProject = !project;
  const label = urlLabel(group.key);
  const date = new Date(group.created_at * 1000);
  const delta = latest ? scoreDelta(latest.score, latest.scoring_version, latest.previous_score, latest.previous_version) : null;
  const scoreColor = latest && latest.score >= 80 ? 'text-emerald-700 bg-emerald-50 dark:text-emerald-300 dark:bg-emerald-950' : latest && latest.score >= 40 ? 'text-amber-700 bg-amber-50 dark:text-amber-300 dark:bg-amber-950' : 'text-rose-700 bg-rose-50 dark:text-rose-300 dark:bg-rose-950';
  const rowClass = `grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 py-4 pr-4 text-left transition-colors hover:bg-muted/50 sm:grid-cols-[minmax(0,1fr)_9rem_8rem] sm:pr-5 ${isProject ? 'pl-4 sm:pl-5' : isUrl ? 'pl-10 sm:pl-20' : 'pl-7 sm:pl-12'}`;
  const content = <>
    <span className="flex min-w-0 items-center gap-3">
      {!isUrl && <ChevronRight aria-hidden="true" className={`size-4 shrink-0 text-muted-foreground transition-transform ${open ? 'rotate-90' : ''}`} />}
      {!isUrl && <span className={`hidden size-9 shrink-0 items-center justify-center rounded-lg sm:flex ${isProject ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'}`}>{isProject ? <Folder aria-hidden="true" className="size-4" /> : <Globe2 aria-hidden="true" className="size-4" />}</span>}
      <span className="min-w-0">
        <span className={`block break-all ${isProject ? 'font-semibold' : 'font-medium'} ${isUrl ? 'font-mono text-sm' : 'text-sm sm:text-base'}`}>
          {isUrl ? label.path : group.key}
          {isUrl && <ArrowUpRight aria-hidden="true" className="ml-1 inline size-3.5 text-muted-foreground" />}
        </span>
        <span className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
          {isUrl ? <span className="font-medium tracking-wide">{label.protocol}</span> : <span>{isProject ? countLabel(group.host_count, 'host') : 'Host'}</span>}
          {!hostname && <><span aria-hidden="true">·</span><span>{countLabel(group.url_count, 'URL')}</span></>}
          <span aria-hidden="true">·</span><span>{countLabel(group.scan_count, 'scan')}</span>
        </span>
      </span>
    </span>
    <time dateTime={date.toISOString()} title={date.toLocaleString()} className="col-start-1 row-start-2 text-xs text-muted-foreground sm:col-start-2 sm:row-start-1 sm:text-right">{formatDistanceToNow(date, { addSuffix: true })}</time>
    <span className="col-start-2 row-start-1 flex flex-col items-end gap-1 sm:col-start-3">
      {latest ? <>
        <span className={`inline-flex items-baseline gap-1 rounded-md px-2.5 py-1 tabular-nums ${scoreColor}`}><strong className="text-base">{formatScore(latest.score)}</strong><span className="text-xs opacity-70">/100</span></span>
        <span title={trendLabel(latest)} className="text-xs text-muted-foreground">{latest.previous_score === null ? 'First scan' : delta === null ? 'Not comparable' : delta === 0 ? 'No change' : `${delta > 0 ? '+' : ''}${formatScore(delta)} pts`}</span>
      </> : <span className="text-xs text-muted-foreground">{isProject ? 'Project' : 'Host'}</span>}
    </span>
  </>;
  return <li className={isProject ? 'border-b border-border/70 last:border-b-0' : ''}>
    {isUrl && latest ? <a href={`/report/${latest.hash}`} title={group.key} className={`${rowClass} focus-visible:outline-2 focus-visible:outline-primary`}>{content}</a> :
      <button type="button" className={`${rowClass} focus-visible:outline-2 focus-visible:outline-primary ${open && isProject ? 'bg-muted/40' : ''}`} aria-expanded={open} aria-controls={id} onClick={() => setOpen(value => !value)}>{content}</button>}
    {!isUrl && <div id={id} hidden={!open}>{open && <ScanGroups project={project ?? group.key} hostname={project ? group.key : undefined} />}</div>}
  </li>;
}
export function ScanGroups({ project, hostname, limit = 10 }: { project?: string; hostname?: string; limit?: number }) {
  const [generation, setGeneration] = useState(0);
  const params = new URLSearchParams({ limit: String(limit) });
  if (project) params.set('project', project);
  if (hostname) params.set('hostname', hostname);
  const { page, error, loading, load, retry } = useScanPage<ScanGroup>(`/api/scan-groups?${params}`);
  return <div data-tour={!project ? "projects" : undefined} aria-busy={loading} className={!project ? 'min-w-0 overflow-hidden rounded-xl border bg-background' : 'min-w-0'}>
    {!project && <div className="flex items-center justify-between gap-4 border-b bg-muted/30 px-4 py-3 sm:px-5">
      <span className="text-xs font-medium text-muted-foreground">Projects / hosts / URLs</span>
      <Button variant="ghost" size="sm" disabled={loading} onClick={() => { setGeneration(value => value + 1); void load(); }}><RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />Refresh projects</Button>
    </div>}
    {page && <ul key={generation}>{page.items.map(group => <GroupRow key={group.key} group={group} project={project} hostname={hostname} />)}</ul>}
    {loading && <p role="status" className="px-5 py-4 text-sm text-muted-foreground">Loading scans…</p>}
    {error && <div role="alert" className="px-5 py-4 text-sm">Unable to load scans. <Button variant="outline" size="sm" onClick={() => void retry()}>Retry</Button></div>}
    {!loading && !error && page?.items.length === 0 && <p className="px-5 py-4 text-sm text-muted-foreground">No scans yet.</p>}
    {page?.next && !error && <div className="px-5 py-3"><Button variant="ghost" size="sm" disabled={loading} onClick={() => void load(page.next)}>Load more</Button></div>}
  </div>;
}
