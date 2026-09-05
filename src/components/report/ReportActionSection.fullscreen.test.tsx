// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ReportActionSection } from './ReportActionSection';

const { capture, submit } = vi.hoisted(() => ({
  capture: vi.fn(),
  submit: vi.fn(),
}));

vi.mock('@/lib/posthogClient', () => ({
  capturePostHogEventWithoutAttribution: capture,
}));

vi.mock('@/lib/leadSubmissions', () => ({
  submitLeadSubmission: submit,
}));

const props = {
  url: 'https://example.com',
  hash: '9249232fefb9a1c0455ba007d7784f6c',
  score: 54,
  shareImageUrl: 'https://example.com/share.png',
};
const DISMISSED_KEY = 'http-scanner.monitoring-fullscreen-dismissed.v1';

beforeEach(() => {
  vi.useFakeTimers();
  capture.mockClear();
  submit.mockReset().mockResolvedValue({
    accepted: true,
    leadId: '7af46242-3570-4d9c-a08d-a70a07b9b817',
  });
  window.localStorage.clear();
  Object.defineProperty(window, 'innerHeight', {
    configurable: true,
    value: 800,
  });
  Object.defineProperty(window, 'scrollY', {
    configurable: true,
    value: 0,
    writable: true,
  });
});

afterEach(() => {
  cleanup();
  vi.runOnlyPendingTimers();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('ReportActionSection fullscreen monitoring prompt', () => {
  it('opens after 20 seconds but not before', () => {
    render(<ReportActionSection {...props} />);

    act(() => vi.advanceTimersByTime(19_999));
    expect(screen.queryByRole('alertdialog', {
      name: 'Security monitoring early access',
    })).toBeNull();

    act(() => vi.advanceTimersByTime(1));
    expect(screen.getByRole('alertdialog', {
      name: 'Security monitoring early access',
    })).not.toBeNull();
  });

  it('tracks the first trigger only once', () => {
    render(<ReportActionSection {...props} />);

    act(() => vi.advanceTimersByTime(20_000));
    act(() => {
      window.scrollY = 1_600;
      window.dispatchEvent(new Event('scroll'));
    });

    expect(capture.mock.calls.filter(([event]) => (
      event === 'monitoring fullscreen prompt viewed'
    ))).toEqual([[
      'monitoring fullscreen prompt viewed',
      { hash: props.hash, score: props.score, trigger: 'time' },
    ]]);
  });

  it('opens after scrolling two viewport heights but not before', () => {
    render(<ReportActionSection {...props} />);

    act(() => {
      window.scrollY = 1_599;
      window.dispatchEvent(new Event('scroll'));
    });
    expect(screen.queryByRole('alertdialog', {
      name: 'Security monitoring early access',
    })).toBeNull();

    act(() => {
      window.scrollY = 1_600;
      window.dispatchEvent(new Event('scroll'));
    });
    expect(screen.getByRole('alertdialog', {
      name: 'Security monitoring early access',
    })).not.toBeNull();
  });

  it('opens immediately when the browser restores a deep scroll position', () => {
    window.scrollY = 1_600;

    render(<ReportActionSection {...props} />);

    expect(screen.getByRole('alertdialog', {
      name: 'Security monitoring early access',
    })).not.toBeNull();
    expect(capture).toHaveBeenCalledWith('monitoring fullscreen prompt viewed', {
      hash: props.hash,
      score: props.score,
      trigger: 'scroll',
    });
  });

  it('uses an in-memory fallback when localStorage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Storage blocked', 'SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Storage blocked', 'SecurityError');
    });

    const firstReport = render(<ReportActionSection {...props} />);
    act(() => vi.advanceTimersByTime(20_000));
    fireEvent.click(screen.getByRole('button', {
      name: 'Close monitoring early access',
    }));

    firstReport.unmount();
    render(<ReportActionSection {...props} hash="7af4624235704d9ca08da70a07b9b817" />);
    act(() => vi.advanceTimersByTime(20_000));

    expect(screen.queryByRole('alertdialog', {
      name: 'Security monitoring early access',
    })).toBeNull();
  });

  it('stays dismissed across report mounts after the user closes it', () => {
    const firstReport = render(<ReportActionSection {...props} />);
    act(() => vi.advanceTimersByTime(20_000));

    fireEvent.click(screen.getByRole('button', {
      name: 'Close monitoring early access',
    }));
    expect(screen.queryByRole('alertdialog', {
      name: 'Security monitoring early access',
    })).toBeNull();

    firstReport.unmount();
    render(<ReportActionSection {...props} hash="7af4624235704d9ca08da70a07b9b817" />);
    act(() => {
      vi.advanceTimersByTime(20_000);
      window.scrollY = 1_600;
      window.dispatchEvent(new Event('scroll'));
    });

    expect(screen.queryByRole('alertdialog', {
      name: 'Security monitoring early access',
    })).toBeNull();
  });

  it('tracks dismissal with the trigger that opened the prompt', () => {
    render(<ReportActionSection {...props} />);
    act(() => {
      window.scrollY = 1_600;
      window.dispatchEvent(new Event('scroll'));
    });

    fireEvent.click(screen.getByRole('button', {
      name: 'Close monitoring early access',
    }));

    expect(capture).toHaveBeenCalledWith('monitoring fullscreen prompt dismissed', {
      hash: props.hash,
      score: props.score,
      trigger: 'scroll',
    });
  });

  it('closes when the prompt is dismissed in another tab', () => {
    render(<ReportActionSection {...props} />);
    act(() => vi.advanceTimersByTime(20_000));
    expect(screen.getByRole('alertdialog', {
      name: 'Security monitoring early access',
    })).not.toBeNull();

    window.localStorage.setItem(DISMISSED_KEY, 'true');
    act(() => window.dispatchEvent(new StorageEvent('storage', {
      key: DISMISSED_KEY,
      newValue: 'true',
    })));

    expect(screen.queryByRole('alertdialog', {
      name: 'Security monitoring early access',
    })).toBeNull();
    expect(capture).not.toHaveBeenCalledWith(
      'monitoring fullscreen prompt dismissed',
      expect.anything()
    );
  });

  it('rechecks dismissal storage immediately before opening', () => {
    render(<ReportActionSection {...props} />);
    window.localStorage.setItem(DISMISSED_KEY, 'true');

    act(() => vi.advanceTimersByTime(20_000));

    expect(screen.queryByRole('alertdialog', {
      name: 'Security monitoring early access',
    })).toBeNull();
    expect(capture).not.toHaveBeenCalledWith(
      'monitoring fullscreen prompt viewed',
      expect.anything()
    );
  });

  it('tracks a conversion and suppresses future prompts after submission', async () => {
    const firstReport = render(<ReportActionSection {...props} />);
    act(() => vi.advanceTimersByTime(20_000));
    const dialog = screen.getByRole('alertdialog', {
      name: 'Security monitoring early access',
    });

    fireEvent.change(dialog.querySelector('input[name="name"]')!, {
      target: { value: 'Ada Lovelace' },
    });
    fireEvent.change(dialog.querySelector('input[name="email"]')!, {
      target: { value: 'ada@example.com' },
    });
    await act(async () => {
      fireEvent.click(dialog.querySelector('button[type="submit"]')!);
    });

    expect(dialog.textContent).toContain('You’re on the list.');
    expect(capture).toHaveBeenCalledWith('monitoring fullscreen prompt converted', {
      hash: props.hash,
      score: props.score,
      trigger: 'time',
    });

    firstReport.unmount();
    render(<ReportActionSection {...props} hash="7af4624235704d9ca08da70a07b9b817" />);
    act(() => vi.advanceTimersByTime(20_000));
    expect(screen.queryByRole('alertdialog', {
      name: 'Security monitoring early access',
    })).toBeNull();
  });

});
