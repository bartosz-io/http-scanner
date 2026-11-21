import { expect, it, vi } from 'vitest';
import { FetchScanHistoryUseCase } from '../usecases/FetchScanHistoryUseCase';
import { createScanHistoryRoute } from './scanHistoryRoute';

const groups = vi.fn().mockResolvedValue({ items: [] });
const history = vi.fn().mockResolvedValue(null);
const app = createScanHistoryRoute(() => new FetchScanHistoryUseCase({ groups, history }));

it.each([
  '/scan-groups?limit=101',
  '/scan-groups?limit=2oops',
  '/scan-groups?hostname=example.com',
  '/report/invalid/history',
])('rejects invalid request %s', async path => {
  expect((await app.request(path)).status).toBe(400);
});

it('maps a rejected cursor to a bad request', async () => {
  groups.mockRejectedValueOnce(new Error('INVALID_PARAMETERS'));
  expect((await app.request('/scan-groups?cursor=broken')).status).toBe(400);
});

it('returns scan groups through the injected dependency', async () => {
  const response = await app.request('/scan-groups?project=example.com&limit=5');
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ items: [] });
  expect(groups).toHaveBeenCalledWith({ project: 'example.com', limit: 5, cursor: undefined, hostname: undefined });
});

it('returns not found for an absent report', async () => {
  const hash = 'a'.repeat(32);
  expect((await app.request(`/report/${hash}/history?limit=5`)).status).toBe(404);
  expect(history).toHaveBeenCalledWith(hash, 5, undefined);
});
