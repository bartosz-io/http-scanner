// @vitest-environment jsdom
import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ScanGroups } from './ScanGroups';
import { ScanHistory } from './report/ScanHistory';
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
it('loads hosts only after expansion and retries errors', async () => {
  const fetcher = vi.fn().mockResolvedValueOnce({ ok: false }).mockResolvedValueOnce({ ok: true, json: async () => ({ items: [{ key: 'example.com', scan_count: 3, url_count: 2, host_count: 1, created_at: 100 }] }) }).mockResolvedValue({ ok: true, json: async () => ({ items: [{ key: 'app.example.com', scan_count: 3, url_count: 2, host_count: 1, created_at: 100 }] }) });
  vi.stubGlobal('fetch', fetcher);
  render(React.createElement(ScanGroups));
  fireEvent.click(await screen.findByText('Retry'));
  fireEvent.click(await screen.findByRole('button', { name: /example.com/ }));
  expect(await screen.findByRole('button', { name: /app.example.com/ })).toBeTruthy();
  expect(fetcher.mock.calls[2][0]).toContain('project=example.com');
});
it('keeps old report summary when outside chart window', async () => {
  const current = { hash: 'old', url: 'https://example.com', created_at: 100, score: 50, scoring_version: 'v1', previous_score: 20, previous_version: 'v1' };
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ current, items: [{ ...current, hash: 'new', created_at: 200, score: 80 }] }) }));
  render(<ScanHistory hash="old" />);
  expect(await screen.findByText(/outside the displayed/)).toBeTruthy();
  expect(fetch).toHaveBeenCalledWith('/api/report/old/history?limit=10', expect.objectContaining({ signal: expect.any(AbortSignal) }));
  expect(screen.getAllByText(/Improved \(\+30 pts\)/).length).toBeGreaterThan(0);
  fireEvent.click(screen.getByText(/Scan list/));
  expect(screen.getByRole('link', { name: /80\/100/ }).getAttribute('href')).toBe('/report/new');
});
it('retries the failed refresh instead of loading the old next cursor', async () => {
  const item = { key: 'example.com', scan_count: 3, url_count: 2, host_count: 1, created_at: 100 };
  const fetcher = vi.fn().mockResolvedValueOnce({ ok: true, json: async () => ({ items: [item], next: 'old-page' }) }).mockResolvedValueOnce({ ok: false }).mockResolvedValue({ ok: true, json: async () => ({ items: [item] }) });
  vi.stubGlobal('fetch', fetcher);
  render(React.createElement(ScanGroups));
  await screen.findByRole('button', { name: /example.com/ });
  fireEvent.click(screen.getByText('Refresh projects'));
  fireEvent.click(await screen.findByText('Retry'));
  await screen.findByRole('button', { name: /example.com/ });
  expect(fetcher.mock.calls[2][0]).toBe('/api/scan-groups?limit=10');
});
it('renders URL paths and rounded scores without nested bordered lists', async () => {
  const point = { hash: 'report', url: 'https://example.com/pricing', score: 19.919191919, scoring_version: 'v1', previous_score: null, previous_version: null, created_at: 100 };
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ items: [{ key: point.url, created_at: 100, scan_count: 1, url_count: 1, host_count: 1, latest: point }] }) }));
  render(<ScanGroups project="example.com" hostname="example.com" />);
  const link = await screen.findByRole('link', { name: /pricing/ });
  expect(link.getAttribute('href')).toBe('/report/report');
  expect(screen.getByText('19.92')).toBeTruthy();
  expect(screen.getByRole('list').className).not.toMatch(/rounded|border/);
  expect(screen.queryByText(/19\.919191/)).toBeNull();
});
it('connects legacy history points and labels the time axis', async () => {
  const first = { hash: 'first', url: 'https://example.com', created_at: 1704067200, score: 20, scoring_version: null, previous_score: null, previous_version: null };
  const last = { ...first, hash: 'last', created_at: 1704240000, score: 80 };
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ current: last, items: [last, first] }) }));
  render(<ScanHistory hash="last" />);
  const chart = await screen.findByRole('img', { name: /Score history/ });
  expect(chart.querySelectorAll('line[stroke-width="2"]').length).toBe(1);
  expect(chart.querySelectorAll('[data-time-tick]').length).toBe(3);
  expect(chart.textContent).toContain('2024');
});
it('collapses the scan list independently of the chart and colors score changes', async () => {
  const base = { url: 'https://example.com', created_at: 100, scoring_version: null, previous_version: null };
  const points = [{ ...base, hash: 'up', score: 80, previous_score: 60 }, { ...base, hash: 'down', score: 60, previous_score: 70 }, { ...base, hash: 'same', score: 70, previous_score: 70 }];
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ current: points[0], items: points, next: 'older' }) }));
  render(<ScanHistory hash="up" />);
  const chart = await screen.findByRole('img', { name: /Score history/ });
  expect(chart.closest('details')).toBeNull();
  const summary = screen.getByText(/Scan list/);
  const accordion = summary.closest('details')!;
  expect(accordion.open).toBe(false);
  fireEvent.click(summary);
  expect(accordion.open).toBe(true);
  const list = accordion.querySelector('ul')!;
  expect(list.textContent).toContain('Improved (+20 pts)');
  expect(list.querySelector('.text-emerald-700')).not.toBeNull();
  expect(list.querySelector('.text-rose-700')).not.toBeNull();
  expect(screen.getByText('Load older scans').closest('details')).toBe(accordion);
});
