import { createPortal } from 'react-dom';
import { useEffect, useRef, useState } from 'react';
import { ChartNoAxesCombined, FolderTree, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

const STORAGE_KEY = 'http-scanner:features-tour:v1';
type Step = 'projects' | 'history' | 'dismissed';
function save(step: Step) {
  try { localStorage.setItem(STORAGE_KEY, step); } catch { /* Storage may be unavailable in private browsing. */ }
}
export function FeatureWalkthrough() {
  const [step, setStep] = useState<Step | null>(null);
  const [available, setAvailable] = useState(false);
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const advanceRequested = useRef(false);
  const target = useRef<HTMLElement | null>(null);
  const highlighted = useRef<HTMLElement | null>(null);
  const panel = useRef<HTMLElement | null>(null);
  const backdrop = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const path = window.location.pathname;
    if (path !== '/' && !/^\/reports\/?$/.test(path) && !/^\/report\/[0-9a-f]{32}\/?$/i.test(path)) return;
    const initialize = () => {
      try {
        const stored = localStorage.getItem(STORAGE_KEY);
        setStep(stored === 'dismissed' || stored === 'history' ? stored : 'projects');
      } catch { setStep('projects'); }
    };
    const timer = window.setTimeout(initialize, 0);
    const sync = (event: StorageEvent) => { if (event.key === STORAGE_KEY) initialize(); };
    window.addEventListener('storage', sync);
    return () => { window.clearTimeout(timer); window.removeEventListener('storage', sync); };
  }, []);

  useEffect(() => {
    if (!step || step === 'dismissed') return;
    let active: HTMLElement | null = null;
    const find = () => {
      const history = document.querySelector<HTMLElement>('[data-tour="history"]');
      const projects = document.querySelector<HTMLElement>('[data-tour="projects"]');
      const feature = step === 'history' ? history ?? projects : projects;
      setAvailable(step === 'projects' ? Boolean(projects) : Boolean(history));
      if (feature === active) return;
      active?.classList.remove('feature-tour-highlight');
      active = feature;
      target.current = feature;
      setAnchor(feature);
      if (!feature) return;
      feature.classList.add('feature-tour-highlight');
      highlighted.current = feature;

    };
    const observer = new MutationObserver(find);
    observer.observe(document.body, { childList: true, subtree: true });
    find();
    return () => {
      observer.disconnect();
      active?.classList.remove('feature-tour-highlight');
      highlighted.current = null;
    };
  }, [step]);

  useEffect(() => {
    const overlay = panel.current;
    const shade = backdrop.current;
    if (!anchor || !overlay || !shade || step === 'dismissed') return;

    const position = () => {
      const rect = anchor.getBoundingClientRect();
      const width = overlay.offsetWidth;
      const height = overlay.offsetHeight;
      const gap = 12;
      const viewportWidth = document.documentElement.clientWidth;
      const viewportHeight = window.innerHeight;
      const clamp = (value: number, max: number) => Math.max(gap, Math.min(value, max - gap));
      const beside = viewportWidth - rect.right >= width + gap * 2;
      const fitsBelow = viewportHeight - rect.bottom >= height + gap * 2;
      const above = !beside && !fitsBelow && rect.top >= height + gap * 2;
      const left = beside ? rect.right + gap : clamp(rect.left, viewportWidth - width);
      const top = beside ? clamp(rect.top, viewportHeight - height) :
        above ? rect.top - height - gap : clamp(rect.bottom + gap, viewportHeight - height);
      overlay.dataset.placement = beside ? 'right' : above ? 'above' : 'below';
      overlay.style.left = `${left}px`;
      overlay.style.top = `${top}px`;
      const visibility = rect.bottom <= 0 || rect.top >= viewportHeight ? 'hidden' : 'visible';
      overlay.style.visibility = visibility;
      shade.style.visibility = visibility;
      const spotlightPadding = 6;
      shade.style.left = `${rect.left - spotlightPadding}px`;
      shade.style.top = `${rect.top - spotlightPadding}px`;
      shade.style.width = `${rect.width + spotlightPadding * 2}px`;
      shade.style.height = `${rect.height + spotlightPadding * 2}px`;
    };

    position();
    if (advanceRequested.current) {
      advanceRequested.current = false;
      anchor.scrollIntoView?.({ behavior: 'instant', block: 'center' });
      position();
      overlay.focus({ preventScroll: true });
    }
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(position);
    observer?.observe(anchor);
    observer?.observe(overlay);
    observer?.observe(document.body);
    window.addEventListener('scroll', position, true);
    window.addEventListener('resize', position);
    return () => {
      observer?.disconnect();
      window.removeEventListener('scroll', position, true);
      window.removeEventListener('resize', position);
    };
  }, [anchor, step]);

  function dismiss() {
    const hadFocus = panel.current?.contains(document.activeElement);
    save('dismissed');
    setStep('dismissed');
    highlighted.current?.classList.remove('feature-tour-highlight');
    if (hadFocus && target.current) {
      const previousTabIndex = target.current.getAttribute('tabindex');
      target.current.setAttribute('tabindex', '-1');
      target.current.focus({ preventScroll: true });
      if (previousTabIndex === null) target.current.removeAttribute('tabindex');
      else target.current.setAttribute('tabindex', previousTabIndex);
    }
  }
  if (!step || step === 'dismissed' || !anchor) return null;
  const projects = step === 'projects';
  const FeatureIcon = projects ? FolderTree : ChartNoAxesCombined;
  return createPortal(<>
    <div ref={backdrop} aria-hidden="true" className="feature-tour-backdrop pointer-events-none fixed z-40 rounded-xl" />
    <aside ref={panel} tabIndex={-1} role="region" aria-label="New features walkthrough" onKeyDown={event => { if (event.key === 'Escape') dismiss(); }} className="feature-tour-overlay fixed z-50 w-[min(20rem,calc(100%_-_1.5rem))] max-h-[calc(100dvh_-_1.5rem)] rounded-xl border border-sky-200 bg-background p-4 shadow-lg dark:border-sky-800">
      <span aria-hidden="true" className="feature-tour-arrow absolute size-3 rotate-45 border-sky-200 bg-background dark:border-sky-800" />
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-semibold uppercase tracking-wide text-primary">What’s new · {projects ? '1' : '2'} / 2</span>
        <Button variant="ghost" size="icon" className="size-8" aria-label="Dismiss walkthrough" onClick={dismiss}><X /></Button>
      </div>
      <h2 className="mt-2 flex items-center gap-2 text-lg font-semibold">
        <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-lg bg-sky-100 text-sky-700 dark:bg-sky-900 dark:text-sky-200"><FeatureIcon className="size-4" /></span>
        {projects ? 'Your scans, organized' : 'See progress over time'}
      </h2>
      <p className="mt-2 text-sm text-muted-foreground">{projects ? 'Project → host → URL. Expand the highlighted groups to find a page, or use report breadcrumbs to move between levels.' : available ? 'The chart connects scores over time. Open “Scan list” for individual reports: green means improvement, red means decline. Load older scans to explore more history.' : 'Open any scan report to see its history and chart. Expand a project, choose a host, then open a URL — or run your first scan.'}</p>
      <div className="mt-4 flex flex-wrap items-center gap-2">

        {projects ? <Button size="sm" onClick={() => { advanceRequested.current = true; save('history'); setStep('history'); }}>Next: history</Button> : available ? <Button size="sm" onClick={dismiss}>Got it</Button> : <Button size="sm" asChild><a href="/">Scan a URL</a></Button>}
      </div>
      <button type="button" onClick={dismiss} className="mt-3 text-xs text-muted-foreground underline hover:text-foreground">Don’t show this again</button>
    </aside>
  </>, document.body);
}
