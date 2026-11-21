import { useEffect, useState } from 'react';
import { Folder, Globe2 } from 'lucide-react';
import { ScanGroups } from '@/components/ScanGroups';

export const ReportsIsland = () => {
  const [selection, setSelection] = useState<{ project?: string; hostname?: string }>({});
  useEffect(() => {
    const update = () => {
      const params = new URLSearchParams(window.location.search);
      const project = params.get('project') || undefined;
      const hostname = project ? params.get('hostname') || undefined : undefined;
      setSelection({ project, hostname });
    };
    // Read browser URL after hydration; also support history navigation.
    window.addEventListener('popstate', update);
    const timer = window.setTimeout(update, 0);
    return () => { window.clearTimeout(timer); window.removeEventListener('popstate', update); };
  }, []);
  const { project, hostname } = selection;
  if (!project) return <ScanGroups limit={25} />;
  return <div data-tour="projects" className="space-y-4">
    <nav aria-label="Project navigation" className="flex flex-wrap gap-2 text-sm text-muted-foreground">
      <a href="/reports" className="underline">All projects</a>
      {hostname && <><span aria-hidden="true">/</span><a className="break-all underline" href={`/reports?${new URLSearchParams({ project })}`}>{project}</a></>}
    </nav>
    <div className="overflow-hidden rounded-xl border">
      <div className="flex items-center gap-3 bg-muted/40 px-5 py-4"><Folder aria-hidden="true" className="size-4 shrink-0" /><h2 className="break-all font-semibold">{project}</h2><span className="ml-auto text-xs text-muted-foreground">Project</span></div>
      {hostname && <div className="flex items-center gap-3 px-7 py-4 sm:px-12"><Globe2 aria-hidden="true" className="size-4 shrink-0" /><h3 className="break-all font-medium">{hostname}</h3><span className="ml-auto text-xs text-muted-foreground">Host</span></div>}
      <ScanGroups key={`${project}/${hostname ?? ''}`} project={project} hostname={hostname} limit={25} />
    </div>
  </div>;
};
