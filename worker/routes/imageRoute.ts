import { Hono } from 'hono';
import { createErrorResponse } from '../impl/middleware/errorHandler';
import type { ImageRepository } from '../interfaces/repositories/ImageRepository';

export function createImageRoute<Bindings extends object>(
  createReader: (bindings: Bindings) => Pick<ImageRepository, 'readImage'>
) {
  const route = new Hono<{ Bindings: Bindings }>();
  route.get('/:key', async (c) => {
    try {
      const bytes = await createReader(c.env).readImage(c.req.param('key'));
      if (bytes === null) {
        return c.json(createErrorResponse('NOT_FOUND', 'Image not found'), 404);
      }

      return new Response(bytes, {
        headers: {
          'Content-Type': new Uint8Array(bytes)[0] === 60 ? 'image/svg+xml' : 'image/png',
          'Cache-Control': 'public, max-age=2592000',
          'Access-Control-Allow-Origin': '*',
          'Content-Disposition': 'inline',
          'Content-Length': String(bytes.byteLength),
        },
      });
    } catch (error) {
      console.error('Error serving image:', error);
      return c.json(createErrorResponse('INTERNAL_ERROR', 'Failed to serve image'), 500);
    }
  });
  return route;
}
