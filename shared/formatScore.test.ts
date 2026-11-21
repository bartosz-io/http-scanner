import { expect, it } from 'vitest';
import { formatScore } from './formatScore';
it.each([[19.919191919, '19.92'], [19.19191919, '19.19'], [80, '80'], [80.5, '80.5'], [0, '0'], [99.9999, '100']])('formats %s with at most two decimals', (score, formatted) => {
  expect(formatScore(score as number)).toBe(formatted);
});
