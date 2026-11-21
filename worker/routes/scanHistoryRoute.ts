import { HISTORY_PAGE_SIZE } from '../../shared/scanHistory';
import { Hono } from 'hono';
import type { FetchScanHistoryUseCase } from '../usecases/FetchScanHistoryUseCase';

export function createScanHistoryRoute<Bindings extends object>(
  createUseCase: (bindings: Bindings) => Pick<FetchScanHistoryUseCase, 'groups' | 'history'>
) {
  const app = new Hono<{ Bindings: Bindings }>();
  app.onError((error, c) => {
    if (error.message === 'INVALID_PARAMETERS') return c.json({ error: 'Invalid parameters' }, 400);
    if (error.message === 'GROUPS_NOT_READY') return c.json({ error: 'Scan groups are being prepared. Please try again later.' }, 503);
    console.error('Scan history query failed', error);
    return c.json({ error: 'Unable to load scan history' }, 500);
  });
  app.get('/scan-groups', async c => {
    const useCase = createUseCase(c.env);
    const result = await useCase.groups({ project: c.req.query('project') || undefined, hostname: c.req.query('hostname') || undefined, cursor: c.req.query('cursor'), limit: Number(c.req.query('limit') ?? 10) });
    return c.json(result);
  });
  app.get('/report/:hash/history', async c => {
    const useCase = createUseCase(c.env);
    const result = await useCase.history(c.req.param('hash'), Number(c.req.query('limit') ?? HISTORY_PAGE_SIZE), c.req.query('cursor'));
    return result ? c.json(result) : c.json({ error: 'Report not found' }, 404);
  });
  return app;
}
