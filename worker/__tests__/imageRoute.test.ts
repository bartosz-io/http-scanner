import { expect, it, vi } from 'vitest';
import { createImageRoute } from '../routes/imageRoute';

it.each([
  [0x89, 'image/png'],
  [0x3c, 'image/svg+xml'],
] as const)('serves stored bytes starting with %i', async (prefix, mime) => {
  const readImage = vi.fn().mockResolvedValue(Uint8Array.of(prefix).buffer);
  const route = createImageRoute(() => ({ readImage }));
  const response = await route.request('/preview');
  expect(readImage).toHaveBeenCalledWith('preview');
  expect(response.status).toBe(200);
  expect(response.headers.get('content-type')).toBe(mime);
  expect(response.headers.get('content-length')).toBe('1');
  expect(new Uint8Array(await response.arrayBuffer())).toEqual(Uint8Array.of(prefix));
});

it('returns 404 for a missing image', async () => {
  const route = createImageRoute(() => ({ readImage: async () => null }));
  expect((await route.request('/missing')).status).toBe(404);
});
