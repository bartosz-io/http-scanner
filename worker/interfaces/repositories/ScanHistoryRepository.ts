import type { GroupQuery, HistoryPage, ScanGroup, ScanPage } from '../../../shared/scanHistory';
export interface ScanHistoryRepository {
  groups(query: GroupQuery): Promise<ScanPage<ScanGroup>>;
  history(hash: string, limit: number, cursor?: string): Promise<HistoryPage | null>;
}
