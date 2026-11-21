// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { FeatureWalkthrough } from './FeatureWalkthrough';
function addTarget(name: string) {
  const target = document.createElement('section');
  target.dataset.tour = name;
  target.getBoundingClientRect = () => new DOMRect(20, 300, 300, 180);
  document.body.append(target);
}
beforeEach(() => {
  Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, value: 360 });
  addTarget('projects');
});
afterEach(() => { cleanup(); localStorage.clear(); document.body.innerHTML = ''; });
it('remembers dismissal and does not show again on remount', async () => {
  const view = render(<FeatureWalkthrough />);
  fireEvent.click(await screen.findByRole('button', { name: 'Dismiss walkthrough' }));
  expect(localStorage.getItem('http-scanner:features-tour:v1')).toBe('dismissed');
  view.unmount(); render(<FeatureWalkthrough />);
  expect(screen.queryByRole('region', { name: 'New features walkthrough' })).toBeNull();
});
it('persists the history step across navigation and completes after finding history', async () => {
  const view = render(<FeatureWalkthrough />);
  fireEvent.click(await screen.findByRole('button', { name: 'Next: history' }));
  expect(localStorage.getItem('http-scanner:features-tour:v1')).toBe('history');
  expect(await screen.findByText(/Open any scan report/)).toBeTruthy();
  view.unmount();
  addTarget('history');
  render(<FeatureWalkthrough />);
  fireEvent.click(await screen.findByRole('button', { name: 'Got it' }));
  expect(localStorage.getItem('http-scanner:features-tour:v1')).toBe('dismissed');
});

it('places the tip beside its target and highlights the feature automatically', async () => {
  render(<FeatureWalkthrough />);
  const tip = await screen.findByRole('region', { name: 'New features walkthrough' });
  const target = document.querySelector('[data-tour="projects"]')!;
  expect(tip.parentElement).toBe(document.body);
  expect(tip.style.left).toBe('332px');
  expect(tip.getAttribute('data-placement')).toBe('right');
  expect(target.classList.contains('feature-tour-highlight')).toBe(true);
  expect(tip.className).toContain('fixed');
  fireEvent.click(screen.getByRole('button', { name: 'Dismiss walkthrough' }));
  expect(target.classList.contains('feature-tour-highlight')).toBe(false);
});
