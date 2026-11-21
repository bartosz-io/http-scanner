import type { GroupQuery } from '../../shared/scanHistory';
import type { ScanHistoryRepository } from '../interfaces/repositories/ScanHistoryRepository';
import { isValidReportHash } from '../../shared/reportHash';
export class FetchScanHistoryUseCase {
  constructor(private readonly repository: ScanHistoryRepository) {}
  groups(query: GroupQuery) {
    this.validate(query.limit, query.cursor);
    if ((query.hostname && !query.project) || (query.project?.length ?? 0) > 253 || (query.hostname?.length ?? 0) > 253) throw new Error('INVALID_PARAMETERS');
    return this.repository.groups(query);
  }
  history(hash: string, limit: number, cursor?: string) {
    this.validate(limit, cursor);
    if (!isValidReportHash(hash)) throw new Error('INVALID_PARAMETERS');
    return this.repository.history(hash, limit, cursor);
  }
  private validate(limit: number, cursor?: string) {
    if (!Number.isInteger(limit) || limit < 1 || limit > 100 || (cursor?.length ?? 0) > 12000) throw new Error('INVALID_PARAMETERS');
  }
}
