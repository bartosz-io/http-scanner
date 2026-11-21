import { expect, it } from 'vitest';
import { getScanIdentity } from './scanIdentity';
import { scoreDelta, CURRENT_SCORING_VERSION } from './scanHistory';

it.each([
  ['https://APP.Example.co.uk.:8443/login', 'app.example.co.uk', 'example.co.uk'],
  ['https://a.github.io', 'a.github.io', 'a.github.io'],
  ['https://b.github.io', 'b.github.io', 'b.github.io'],
  ['https://bücher.de', 'xn--bcher-kva.de', 'xn--bcher-kva.de'],
  ['https://8.8.8.8', '8.8.8.8', '8.8.8.8'],
])('groups %s', (url, hostname, projectKey) => {
  expect(getScanIdentity(url)).toEqual({ hostname, projectKey });
});
it('compares legacy baseline scores but rejects changed versions', () => {
  expect(scoreDelta(20, 'v1', 0, 'v1')).toBe(20);
  expect(scoreDelta(20, 'v1', 20, 'v1')).toBe(0);
  expect(scoreDelta(20, 'v1', 30, 'v1')).toBe(-10);
  expect(scoreDelta(20, null, 30, null)).toBe(-10);
  expect(scoreDelta(50, CURRENT_SCORING_VERSION, 30, null)).toBe(20);
  expect(scoreDelta(50, null, 30, CURRENT_SCORING_VERSION)).toBe(20);
  expect(scoreDelta(50, "future-version", 30, null)).toBeNull();
  expect(scoreDelta(20, 'v2', 30, 'v1')).toBeNull();
  expect(scoreDelta(20, 'v1', null, null)).toBeNull();
});
