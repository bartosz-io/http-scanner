/** Presentation only: retain full precision for scoring and comparisons. */
export function formatScore(score: number): string {
  return Number(score.toFixed(2)).toString();
}
