import { useCallback, useEffect, useRef, useState } from 'react';
import type { ScanPage } from '@shared/scanHistory';

export function useScanPage<T, P extends ScanPage<T> = ScanPage<T>>(url: string) {
  const [page, setPage] = useState<P | null>(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);
  const lastCursor = useRef<string | undefined>(undefined);
  const request = useRef<AbortController | null>(null);
  const load = useCallback(async (cursor?: string) => {
    lastCursor.current = cursor;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    await Promise.resolve();
    if (controller.signal.aborted) return;
    if (!cursor) setPage(null);
    setLoading(true);
    setError(false);
    try {
      const response = await fetch(`${url}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`, { signal: controller.signal });
      if (!response.ok) throw new Error('Request failed');
      const data = await response.json() as P;
      if (!controller.signal.aborted) setPage(previous => ({ ...data, items: cursor && previous ? [...previous.items, ...data.items] : data.items }));
    } catch {
      if (!controller.signal.aborted) setError(true);
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [url]);
  useEffect(() => {
    const controller = new AbortController();
    request.current = controller;
    fetch(url, { signal: controller.signal }).then(async response => {
      if (!response.ok) throw new Error('Request failed');
      const data = await response.json() as P;
      if (!controller.signal.aborted) { setPage(data); setError(false); }
    }).catch(() => {
      if (!controller.signal.aborted) setError(true);
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => request.current?.abort();
  }, [url]);
  return { page, loading, error, load, retry: () => load(lastCursor.current) };
}
