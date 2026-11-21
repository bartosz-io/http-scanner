// Bump whenever scoring rules or weights change. Never backfill legacy scores.
export const CURRENT_SCORING_VERSION = '2026-11-16';
// User confirmed pre-versioned reports use this baseline. Keep fixed on future bumps.
export const LEGACY_SCORING_VERSION = '2026-11-16';
export const HISTORY_PAGE_SIZE = 10;
export interface ScanPoint {
  scan_number?: number;
  total_scans?: number;
  hash: string;
  url: string;
  created_at: number;
  score: number;
  scoring_version: string | null;
  previous_score: number | null;
  previous_version: string | null;
}
export interface ScanGroup {
  key: string;
  created_at: number;
  scan_count: number;
  url_count: number;
  host_count: number;
  latest?: ScanPoint;
}
export interface ScanPage<T> { items: T[]; next?: string }
export interface HistoryPage extends ScanPage<ScanPoint> { current: ScanPoint }
export interface GroupQuery { project?: string; hostname?: string; cursor?: string; limit: number }
export function scoreDelta(score: number, version: string | null, previous: number | null, previousVersion: string | null): number | null {
  return (version ?? LEGACY_SCORING_VERSION) === (previousVersion ?? LEGACY_SCORING_VERSION) && previous !== null ? score - previous : null;
}
export function trendLabel(point: ScanPoint): string {
  if (point.previous_score === null) return 'First scan — scan again to see a trend';
  const delta = scoreDelta(point.score, point.scoring_version, point.previous_score, point.previous_version);
  if (delta === null) return 'Not comparable — scoring rules changed';
  if (delta === 0) return 'Unchanged (0 pts)';
  return `${delta > 0 ? 'Improved' : 'Declined'} (${delta > 0 ? '+' : ''}${Math.round(delta * 100) / 100} pts)`;
}
