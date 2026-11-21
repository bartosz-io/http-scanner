// @vitest-environment jsdom

import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { capturePostHogEventWithoutAttribution } from '@/lib/posthogClient';
import { ScanForm } from './ScanForm';

vi.mock('@/lib/posthogClient', () => ({
  capturePostHogEvent: vi.fn(),
  capturePostHogEventWithoutAttribution: vi.fn(),
}));

const capture = vi.mocked(capturePostHogEventWithoutAttribution);
const fetchScan = vi.fn();

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  fetchScan.mockImplementation(async () => Response.json({ hash: 'example' }));
  vi.stubGlobal('fetch', fetchScan);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderForm() {
  const onScanSuccess = vi.fn();
  render(
    <ScanForm
      scannerMode="security-headers"
      onScanStart={vi.fn()}
      onScanError={vi.fn()}
      onScanSuccess={onScanSuccess}
    />
  );
  return onScanSuccess;
}

async function submitScan() {
  const user = userEvent.setup();
  await user.type(screen.getByRole('textbox', { name: /enter website URL/i }), 'example.com');
  await user.click(screen.getByRole('button', { name: /scan now/i }));
}

it('runs a scan without answering the question', async () => {
  const onSuccess = renderForm();
  await screen.findByRole('group', { name: /what brought you here today/i });
  await submitScan();
  await waitFor(() => expect(onSuccess).toHaveBeenCalledOnce());
  expect(capture.mock.calls.map(([event]) => event)).toEqual([
    'scan intent survey viewed',
    'scan intent survey scan submitted',
    'scan intent survey scan succeeded',
  ]);
});

it('records the selected intent once and keeps it out of the scan request', async () => {
  const onSuccess = renderForm();
  const user = userEvent.setup();
  await user.click(await screen.findByRole('radio', { name: /check a client/i }));
  await user.click(screen.getByRole('radio', { name: /verify a recent change/i }));
  await submitScan();
  await waitFor(() => expect(onSuccess).toHaveBeenCalledOnce());
  expect(capture.mock.calls.filter(([event]) => event === 'scan intent survey answered')).toEqual([
    [
      'scan intent survey answered',
      expect.objectContaining({ intent: 'verify_deployment', survey_version: 'v2' }),
      { transport: 'sendBeacon', send_instantly: true },
    ],
  ]);
  expect(fetchScan).toHaveBeenCalledWith('/api/scan', expect.objectContaining({
    body: JSON.stringify({ url: 'https://example.com' }),
  }));

  cleanup();
  const nextSuccess = renderForm();
  await submitScan();
  await waitFor(() => expect(nextSuccess).toHaveBeenCalledOnce());
  expect(screen.queryByRole('group', { name: /what brought you here today/i })).toBeNull();
  expect(capture.mock.calls.filter(([event]) => event === 'scan intent survey viewed')).toHaveLength(1);
});

it('keeps the question visible on return until a scan is submitted without counting another impression', async () => {
  renderForm();
  await screen.findByRole('group', { name: /what brought you here today/i });
  await waitFor(() => expect(capture.mock.calls.filter(([event]) => event === 'scan intent survey viewed')).toHaveLength(1));

  cleanup();
  renderForm();
  await screen.findByRole('group', { name: /what brought you here today/i });
  expect(capture.mock.calls.filter(([event]) => event === 'scan intent survey viewed')).toHaveLength(1);
});

it('sends the chosen answer even if the visibility observer has not run', async () => {
  vi.stubGlobal('IntersectionObserver', class {
    observe() {}
    disconnect() {}
  });
  const onSuccess = renderForm();
  const user = userEvent.setup();
  await user.click(await screen.findByRole('radio', { name: /check a client/i }));
  await submitScan();
  await waitFor(() => expect(onSuccess).toHaveBeenCalledOnce());

  expect(capture.mock.calls.map(([event]) => event)).toEqual([
    'scan intent survey viewed',
    'scan intent survey answered',
    'scan intent survey scan submitted',
    'scan intent survey scan succeeded',
  ]);
});
