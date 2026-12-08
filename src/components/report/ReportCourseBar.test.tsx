// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ReportActionSection } from './ReportActionSection';

vi.mock('@/lib/posthogClient', () => ({
  capturePostHogEventWithoutAttribution: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('shows the offer bar only after the report card has passed above the viewport', () => {
  render(<ReportActionSection headers={{ detected: [], missing: [], leaking: [] }} />);
  const button = () => screen.queryByRole('button', { name: 'See course offer' });

  expect(button()).toBeNull();

  const bounds = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect');
  bounds.mockReturnValue({ bottom: -1 } as DOMRect);
  fireEvent.scroll(window);
  expect(button()).not.toBeNull();

  const offer = screen.getByRole('region', { name: 'Security Starter Kit course offer' });
  const scrollIntoView = vi.fn();
  Object.defineProperty(offer, 'scrollIntoView', { value: scrollIntoView });
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  fireEvent.click(screen.getByRole('button', { name: 'See course offer' }));
  expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'instant', block: 'start' });
  expect(document.activeElement).toBe(offer);

  bounds.mockReturnValue({ bottom: 1 } as DOMRect);
  fireEvent.scroll(window);
  expect(button()).toBeNull();
});
