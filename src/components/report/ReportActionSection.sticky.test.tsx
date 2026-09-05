// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ReportActionSection } from './ReportActionSection';

const { capture } = vi.hoisted(() => ({ capture: vi.fn() }));

vi.mock('@/lib/posthogClient', () => ({
  capturePostHogEventWithoutAttribution: capture,
}));

const props = {
  url: 'https://example.com',
  hash: '9249232fefb9a1c0455ba007d7784f6c',
  shareImageUrl: 'https://example.com/share.png',
};

let formBottom = 500;

function renderSection(score = 40) {
  return render(<ReportActionSection {...props} score={score} />);
}

function scrollPastForm(bottom: number) {
  formBottom = bottom;
  fireEvent.scroll(window);
}

beforeEach(() => {
  capture.mockClear();
  formBottom = 500;
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() => ({
    bottom: formBottom,
    height: 400,
    left: 0,
    right: 1000,
    top: formBottom - 400,
    width: 1000,
    x: 0,
    y: formBottom - 400,
    toJSON: () => ({}),
  }));
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('ReportActionSection sticky monitoring CTA', () => {
  it('appears after the headers boundary and hides above it', () => {
    renderSection();

    expect(screen.queryByRole('button', { name: 'Get early access' })).toBeNull();

    scrollPastForm(-1);
    expect(screen.getByRole('button', { name: 'Get early access' })).not.toBeNull();
    expect(screen.getByText('Security Monitoring')).not.toBeNull();
    expect(screen.getByText('· Know when your security drops')).not.toBeNull();

    scrollPastForm(1);
    expect(screen.queryByRole('button', { name: 'Get early access' })).toBeNull();
  });

  it('does not offer sticky monitoring below the score boundary', () => {
    renderSection(39.99);

    expect(screen.queryByRole('button', { name: 'Get early access' })).toBeNull();
  });

  it('appears when one fast scroll moves the form entirely above the viewport', () => {
    renderSection();

    scrollPastForm(-500);

    expect(screen.getByRole('button', { name: 'Get early access' })).not.toBeNull();
  });

  it('scrolls to the monitoring form and tracks impressions and clicks', () => {
    renderSection();
    scrollPastForm(-1);

    const target = document.getElementById('monitoring-early-access');
    expect(target).not.toBeNull();
    if (!target) {
      return;
    }
    const scrollIntoView = vi.fn();
    Object.defineProperty(target, 'scrollIntoView', { value: scrollIntoView });

    fireEvent.click(screen.getByRole('button', { name: 'Get early access' }));

    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
    expect(capture).toHaveBeenCalledWith('monitoring sticky cta viewed', {
      hash: props.hash,
      score: 40,
    });
    expect(capture).toHaveBeenCalledWith('monitoring sticky cta clicked', {
      hash: props.hash,
      score: 40,
    });
  });
});
