import { useCallback, useEffect, useRef, useState } from 'react';
import { capturePostHogEventWithoutAttribution } from '@/lib/posthogClient';
import type { ScannerMode } from '@/lib/reportView';

const SURVEY_VERSION = 'v3';
const STORAGE_KEY = `http-scanner.scan-intent-survey.${SURVEY_VERSION}`;

export const SCAN_INTENTS = [
  { id: 'fix_own_site', label: 'Find what to fix on my site' },
  { id: 'verify_deployment', label: 'Verify a recent change or deployment' },
  { id: 'check_client_site', label: 'Check a client’s site' },
  { id: 'learn_headers', label: 'Learn how security headers work' },
  { id: 'other', label: 'Something else' },
] as const;

type ScanIntent = (typeof SCAN_INTENTS)[number]['id'];

type SurveyStatus = 'viewed' | 'submitted';

function readStatus() {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function rememberStatus(status: SurveyStatus) {
  try {
    window.localStorage.setItem(STORAGE_KEY, status);
  } catch {
    // The current mount still tracks the question once if storage is blocked.
  }
}

type SurveyEvent = 'viewed' | 'answered' | 'scan submitted' | 'scan succeeded';

function track(event: SurveyEvent, scannerMode: ScannerMode, intent?: ScanIntent) {
  try {
    capturePostHogEventWithoutAttribution(`scan intent survey ${event}`, {
      survey_version: SURVEY_VERSION,
      scanner_mode: scannerMode,
      ...(intent ? { intent } : {}),
    }, { transport: 'sendBeacon', send_instantly: true });
  } catch {
    // Analytics should never interfere with scanning.
  }
}

export function useScanIntentSurvey(scannerMode: ScannerMode) {
  const [visible, setVisible] = useState(false);
  const [intent, setIntent] = useState<ScanIntent>();
  const fieldsetRef = useRef<HTMLFieldSetElement>(null);
  const exposed = useRef(false);
  const submitted = useRef(false);

  useEffect(() => {
    // Read browser storage after hydration, before showing the question.
    const frame = window.requestAnimationFrame(() => setVisible(readStatus() !== 'submitted'));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const recordExposure = useCallback(() => {
    if (exposed.current) return;
    const previousStatus = readStatus();
    if (previousStatus === 'submitted') {
      setVisible(false);
      return;
    }
    exposed.current = true;
    if (previousStatus !== 'viewed') {
      rememberStatus('viewed');
      track('viewed', scannerMode);
    }
  }, [scannerMode]);

  useEffect(() => {
    const fieldset = fieldsetRef.current;
    if (!visible || !fieldset || exposed.current) return;

    if (typeof IntersectionObserver === 'undefined') {
      const frame = window.requestAnimationFrame(recordExposure);
      return () => window.cancelAnimationFrame(frame);
    }

    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        recordExposure();
        observer.disconnect();
      }
    }, { threshold: 0.25 });
    observer.observe(fieldset);
    return () => observer.disconnect();
  }, [recordExposure, visible]);

  function chooseIntent(choice: ScanIntent) {
    // A picked answer proves the question was visible without waiting for the observer.
    recordExposure();
    setIntent(choice);
  }

  function recordScanSubmission() {
    if (!exposed.current || submitted.current || readStatus() === 'submitted') return false;
    submitted.current = true;
    rememberStatus('submitted');

    if (intent) track('answered', scannerMode, intent);
    track('scan submitted', scannerMode);
    setVisible(false);
    return true;
  }

  return {
    visible,
    intent,
    chooseIntent,
    fieldsetRef,
    requiresAnswer: () => !intent && !submitted.current && readStatus() !== 'submitted',
    recordScanSubmission,
    recordScanSuccess: () => track('scan succeeded', scannerMode),
  };
}
