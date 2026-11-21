import { expect, it, vi } from 'vitest';
vi.mock('./index', () => ({ default: { fetch: vi.fn().mockResolvedValue(new Response('api')) } }));
import staging from './staging';
it('serves static assets with noindex', async () => {
  const env = { ASSETS: { fetch: vi.fn().mockResolvedValue(new Response('test')) } } as unknown as Env;
  const response = await staging.fetch(new Request('https://staging.example/'), env, {} as ExecutionContext);
  expect(await response.text()).toBe('test');
  expect(response.headers.get('X-Robots-Tag')).toBe('noindex, nofollow');
});
it('blocks contact submissions without sending email', async () => {
  const response = await staging.fetch(new Request('https://staging.example/api/leads', { method: 'POST' }), {} as Env, {} as ExecutionContext);
  expect(response.status).toBe(503);
});
