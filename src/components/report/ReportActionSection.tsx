import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { LeadForm } from './LeadForm';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { capturePostHogEventWithoutAttribution } from '@/lib/posthogClient';
import type { SharingSectionProps } from '@/types/reportTypes';

const FULLSCREEN_PROMPT_DISMISSED_KEY = 'http-scanner.monitoring-fullscreen-dismissed.v1';
type FullscreenPromptTrigger = 'scroll' | 'time';
let fullscreenPromptSuppressedInMemory = false;

function wasFullscreenPromptDismissed() {
  try {
    fullscreenPromptSuppressedInMemory =
      window.localStorage.getItem(FULLSCREEN_PROMPT_DISMISSED_KEY) === 'true';
    return fullscreenPromptSuppressedInMemory;
  } catch {
    return fullscreenPromptSuppressedInMemory;
  }
}

function rememberFullscreenPromptSuppression() {
  fullscreenPromptSuppressedInMemory = true;
  try {
    window.localStorage.setItem(FULLSCREEN_PROMPT_DISMISSED_KEY, 'true');
  } catch {
    // The prompt still remains dismissed for the current page session.
  }
}

export function ReportActionSection(props: SharingSectionProps) {
  if (props.score < 40) {
    return <LeadForm hash={props.hash} score={props.score} variant="paid-help" />;
  }

  return <MonitoringActionSection {...props} />;
}

function MonitoringActionSection(props: SharingSectionProps) {
  const [showStickyCta, setShowStickyCta] = useState(false);
  const [showFullscreenPrompt, setShowFullscreenPrompt] = useState(false);
  const formRef = useRef<HTMLDivElement>(null);
  const impressionTracked = useRef(false);
  const fullscreenPromptHandled = useRef(false);
  const fullscreenPromptTrigger = useRef<FullscreenPromptTrigger | null>(null);

  useEffect(() => {
    if (wasFullscreenPromptDismissed()) {
      fullscreenPromptHandled.current = true;
      return;
    }

    const openFullscreenPrompt = (trigger: FullscreenPromptTrigger) => {
      if (fullscreenPromptHandled.current || wasFullscreenPromptDismissed()) {
        fullscreenPromptHandled.current = true;
        return;
      }

      fullscreenPromptHandled.current = true;
      fullscreenPromptTrigger.current = trigger;
      setShowFullscreenPrompt(true);
      capturePostHogEventWithoutAttribution('monitoring fullscreen prompt viewed', {
        hash: props.hash,
        score: props.score,
        trigger,
      });
    };
    const timer = window.setTimeout(() => openFullscreenPrompt('time'), 20_000);
    const handleScroll = () => {
      if (window.scrollY >= window.innerHeight * 2) {
        openFullscreenPrompt('scroll');
      }
    };
    const handleStorage = (event: StorageEvent) => {
      if (
        event.key === FULLSCREEN_PROMPT_DISMISSED_KEY &&
        event.newValue === 'true'
      ) {
        fullscreenPromptSuppressedInMemory = true;
        fullscreenPromptHandled.current = true;
        fullscreenPromptTrigger.current = null;
        setShowFullscreenPrompt(false);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('storage', handleStorage);
    handleScroll();

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('storage', handleStorage);
    };
  }, [props.hash, props.score]);

  const handleFullscreenPromptOpenChange = (isOpen: boolean) => {
    setShowFullscreenPrompt(isOpen);
    if (!isOpen) {
      fullscreenPromptHandled.current = true;
      rememberFullscreenPromptSuppression();

      if (fullscreenPromptTrigger.current) {
        capturePostHogEventWithoutAttribution('monitoring fullscreen prompt dismissed', {
          hash: props.hash,
          score: props.score,
          trigger: fullscreenPromptTrigger.current,
        });
        fullscreenPromptTrigger.current = null;
      }
    }
  };

  const handleInlineMonitoringSuccess = () => {
    fullscreenPromptHandled.current = true;
    rememberFullscreenPromptSuppression();
    setShowFullscreenPrompt(false);
  };

  const handleFullscreenMonitoringSuccess = () => {
    fullscreenPromptHandled.current = true;
    rememberFullscreenPromptSuppression();

    if (fullscreenPromptTrigger.current) {
      capturePostHogEventWithoutAttribution('monitoring fullscreen prompt converted', {
        hash: props.hash,
        score: props.score,
        trigger: fullscreenPromptTrigger.current,
      });
      fullscreenPromptTrigger.current = null;
    }
  };

  useEffect(() => {
    const updateStickyCta = () => {
      const isBelowFold = (formRef.current?.getBoundingClientRect().bottom ?? 1) <= 0;
      setShowStickyCta(isBelowFold);

      if (isBelowFold && !impressionTracked.current) {
        impressionTracked.current = true;
        capturePostHogEventWithoutAttribution('monitoring sticky cta viewed', {
          hash: props.hash,
          score: props.score,
        });
      }
    };

    const initialCheck = window.setTimeout(updateStickyCta, 0);
    window.addEventListener('scroll', updateStickyCta, { passive: true });
    window.addEventListener('resize', updateStickyCta);

    return () => {
      window.clearTimeout(initialCheck);
      window.removeEventListener('scroll', updateStickyCta);
      window.removeEventListener('resize', updateStickyCta);
    };
  }, [props.hash, props.score]);

  const scrollToForm = () => {
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    capturePostHogEventWithoutAttribution('monitoring sticky cta clicked', {
      hash: props.hash,
      score: props.score,
    });
  };

  return (
    <>
      <div
        id="monitoring-early-access"
        ref={formRef}
        className="h-full scroll-mt-20"
      >
        <LeadForm
          hash={props.hash}
          score={props.score}
          variant="monitoring"
          onSuccess={handleInlineMonitoringSuccess}
        />
      </div>

      {showStickyCta && (
        <aside
          aria-label="Security monitoring early access"
          className="fixed inset-x-0 top-0 z-50 border-b-2 border-orange-500 bg-zinc-950 text-white shadow-xl"
        >
          <div className="site-container mx-auto flex items-center justify-between gap-3 px-4 py-2.5">
            <div className="flex min-w-0 items-center gap-2 text-sm font-bold sm:text-base">
              <span
                aria-hidden="true"
                className="size-3 shrink-0 rounded-full bg-orange-400 shadow-[0_0_10px_rgba(251,146,60,0.95)] motion-safe:animate-pulse"
              />
              <span className="truncate">
                <span>Security Monitoring</span>
                <span className="hidden sm:inline"> · Know when your security drops</span>
              </span>
            </div>
            <button
              type="button"
              onClick={scrollToForm}
              className="shrink-0 rounded-md bg-orange-600 px-4 py-2 text-sm font-bold text-white shadow-md transition-colors hover:bg-orange-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950"
            >
              Get early access
            </button>
          </div>
        </aside>
      )}

      <AlertDialog
        open={showFullscreenPrompt}
        onOpenChange={handleFullscreenPromptOpenChange}
      >
        <AlertDialogContent className="inset-0 top-0 left-0 flex h-dvh w-screen max-w-none translate-x-0 translate-y-0 items-start justify-center overflow-y-auto rounded-none border-0 bg-zinc-950/95 px-4 py-20 sm:max-w-none sm:items-center">
          <AlertDialogTitle className="sr-only">
            Security monitoring early access
          </AlertDialogTitle>
          <AlertDialogDescription className="sr-only">
            Request early access to security monitoring alerts.
          </AlertDialogDescription>
          <AlertDialogCancel
            aria-label="Close monitoring early access"
            className="fixed top-4 right-4 z-10 size-14 rounded-full border-2 border-orange-400 bg-zinc-950 p-0 text-white shadow-lg hover:bg-zinc-800 hover:text-white focus-visible:ring-orange-400"
          >
            <X className="size-8" aria-hidden="true" />
          </AlertDialogCancel>
          <div className="w-full max-w-2xl">
            <LeadForm
              hash={props.hash}
              score={props.score}
              variant="monitoring"
              onSuccess={handleFullscreenMonitoringSuccess}
            />
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
