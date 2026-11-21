import { ChevronRight, Folder, Globe2 } from 'lucide-react';
import { getScanIdentity } from '@shared/scanIdentity';

export function ReportBreadcrumbs({ url }: { url: string }) {
  const { projectKey, hostname } = getScanIdentity(url);
  const parsed = new URL(url);
  const projectQuery = new URLSearchParams({ project: projectKey });
  const hostQuery = new URLSearchParams({ project: projectKey, hostname });
  return <nav data-tour="projects" aria-label="Report location" className="text-sm text-muted-foreground">
    <ol className="flex flex-wrap items-center gap-x-2 gap-y-2">
      <li><a href="/reports" className="hover:text-foreground hover:underline">Projects</a></li>
      <li aria-hidden="true"><ChevronRight className="size-3.5" /></li>
      <li><a href={`/reports?${projectQuery}`} className="inline-flex items-center gap-1.5 break-all hover:text-foreground hover:underline"><Folder aria-hidden="true" className="size-3.5 shrink-0" />{projectKey}</a></li>
      <li aria-hidden="true"><ChevronRight className="size-3.5" /></li>
      <li><a href={`/reports?${hostQuery}`} className="inline-flex items-center gap-1.5 break-all hover:text-foreground hover:underline"><Globe2 aria-hidden="true" className="size-3.5 shrink-0" />{hostname}</a></li>
      <li aria-hidden="true"><ChevronRight className="size-3.5" /></li>
      <li><span aria-current="page" title={url} className="break-all font-mono text-foreground">{parsed.pathname}{parsed.search}</span></li>
    </ol>
  </nav>;
}
