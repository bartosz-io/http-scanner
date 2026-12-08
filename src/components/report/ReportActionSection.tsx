import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, BookOpen } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { capturePostHogEventWithoutAttribution } from '@/lib/posthogClient';
import type { ReportHeaderGroups } from '@/lib/reportView';
import type { HeaderEntry } from '@/types';

const OFFERS = {
  csp: {
    title: 'Review how your site controls script loading',
    description: 'Set up CSP and verify what it blocks in a hands-on lab.',
  },
  reporting: {
    title: 'Want to see what your CSP blocks?',
    description: 'Your CSP has no reporting directive. Learn to collect violation reports.',
  },
  cors: {
    title: 'Should any origin be able to read this response?',
    description: 'This response allows any origin. Learn when to restrict CORS.',
  },
  general: {
    title: 'Build practical browser security skills',
    description: 'Hands-on labs for same-origin policy, CORS, CSP, reporting, and SRI.',
  },
} as const;

function selectAngle(headers: readonly HeaderEntry[]): keyof typeof OFFERS {
  const csp = headers.find(({ name }) => name.toLowerCase() === 'content-security-policy');
  if (csp && (!csp.present || csp.status === 'missing' || csp.status === 'fail' || csp.status === 'partial')) {
    return 'csp';
  }

  const hasWildcardCors = headers.some(({ name, present, value }) =>
    name.toLowerCase() === 'access-control-allow-origin' && present && value?.trim() === '*',
  );
  if (hasWildcardCors) return 'cors';

  const policy = csp?.value?.trim();
  if (csp?.present && policy && !/(?:^|[;,])\s*report-(?:uri|to)(?=\s|[;,]|$)/i.test(policy)) {
    return 'reporting';
  }

  return 'general';
}

export function ReportActionSection({ headers }: { headers: ReportHeaderGroups }) {
  const entries = [...headers.detected, ...headers.missing, ...headers.leaking];
  const angle = selectAngle(entries);
  const offer = OFFERS[angle];
  const missingCsp = angle === 'csp' && entries.some(({ name, present, status }) =>
    name.toLowerCase() === 'content-security-policy' && (!present || status === 'missing'),
  );

  return (
    <CourseOfferCard
      key={angle}
      angle={angle}
      offer={offer}
      title={missingCsp ? 'Your site is missing a Content Security Policy' : offer.title}
    />
  );
}

function CourseOfferCard({
  angle,
  offer,
  title,
}: {
  angle: keyof typeof OFFERS;
  offer: (typeof OFFERS)[keyof typeof OFFERS];
  title: string;
}) {
  const card = useRef<HTMLElement>(null);
  const [showBar, setShowBar] = useState(false);

  useEffect(() => {
    const element = card.current;
    if (!element) return;

    const updateBar = () => setShowBar(element.getBoundingClientRect().bottom <= 0);
    const frame = window.requestAnimationFrame(updateBar);
    window.addEventListener('scroll', updateBar, { passive: true });
    window.addEventListener('resize', updateBar);

    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', updateBar);
      window.removeEventListener('resize', updateBar);
    };
  }, []);

  useEffect(() => {
    const element = card.current;
    if (!element || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting || entry.intersectionRatio < 0.25) return;

      observer.disconnect();
      capturePostHogEventWithoutAttribution('report course offer viewed', { course_angle: angle });
    }, { threshold: 0.25 });

    observer.observe(element);
    return () => observer.disconnect();
  }, [angle]);

  const link = new URL('https://dev-academy.com/security-starter-kit');
  link.search = new URLSearchParams({
    utm_source: 'http_scanner',
    utm_medium: 'referral',
    utm_campaign: 'security_starter_kit',
    utm_content: angle,
  }).toString();

  return (
    <>
      <section ref={card} tabIndex={-1} aria-label="Security Starter Kit course offer" className="relative scroll-mt-20 flex h-full flex-col justify-center rounded-xl border border-amber-300/70 bg-gradient-to-br from-amber-50 via-background to-background p-4 text-left sm:p-5 dark:border-amber-400/35 dark:from-amber-950/30">
        <p className="absolute right-3 top-0 z-10 inline-flex -translate-y-1/2 items-center gap-1.5 rounded-md border border-amber-300/70 bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-950 dark:bg-amber-950 dark:text-amber-200">
          <BookOpen className="size-3.5 shrink-0" aria-hidden="true" />
          Security Starter Kit <span className="font-normal">· Paid course</span>
        </p>
        <div className="grid gap-2.5">
          <div className="min-w-0 space-y-1.5">
            <div>
              <h2 className="text-xl font-semibold leading-tight tracking-tight">{title}</h2>
              <p className="mt-0.5 text-sm leading-snug text-muted-foreground">{offer.description}</p>
            </div>
            <div>
              <Button asChild size="sm" className="max-w-full bg-amber-300 font-semibold text-amber-950 hover:bg-amber-200">
                <a
                  href={link.href}
                  onClick={() => capturePostHogEventWithoutAttribution(
                    'report course offer clicked',
                    { course_angle: angle },
                    { transport: 'sendBeacon', send_instantly: true },
                  )}
                >
                  Explore Security Starter Kit
                  <ArrowUpRight aria-hidden="true" className="size-4" />
                </a>
              </Button>
            </div>
          </div>
          <figure className="space-y-1">
            <img
              src="/images/security-starter-kit-lesson.webp"
              alt="Lesson slide showing how the browser separates two origins"
              width={640}
              height={360}
              loading="lazy"
              className="block h-auto w-full border border-border bg-white"
            />
            <figcaption className="text-xs leading-snug text-muted-foreground">
              From the course: Same-origin policy
            </figcaption>
          </figure>
        </div>
      </section>

      {showBar && (
        <aside aria-label="Security Starter Kit shortcut" className="fixed inset-x-0 top-0 z-50 border-b border-amber-300/70 bg-background shadow-md">
          <div className="site-container mx-auto flex items-center justify-between gap-3 px-4 py-2">
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <BookOpen className="size-4 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden="true" />
              <span className="truncate font-semibold">Security Starter Kit</span>
              <span className="hidden min-w-0 truncate text-muted-foreground sm:block">{title}</span>
            </div>
            <Button
              type="button"
              size="sm"
              className="shrink-0 bg-amber-300 text-amber-950 hover:bg-amber-200"
              onClick={() => {
                capturePostHogEventWithoutAttribution('report course offer bar clicked', { course_angle: angle });
                card.current?.focus({ preventScroll: true });
                card.current?.scrollIntoView({
                  behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
                  block: 'start',
                });
              }}
            >
              See course offer
            </Button>
          </div>
        </aside>
      )}
    </>
  );
}
