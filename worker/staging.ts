import worker from './index';

// Dedicated staging entry point; production keeps its original handler/config.
export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const path = new URL(request.url).pathname;
    let response: Response;
    if (path === '/robots.txt') {
      response = new Response('User-agent: *\nDisallow: /\n', { headers: { 'Content-Type': 'text/plain' } });
    } else if (path === '/api/leads' || path.startsWith('/api/leads/')) {
      response = Response.json({ error: 'Contact submissions are disabled on staging.' }, { status: 503 });
    } else if (['/api/', '/share/', '/report/'].some(prefix => path.startsWith(prefix))) {
      response = await worker.fetch(request, env, ctx);
    } else {
      response = await env.ASSETS.fetch(request);
    }
    const result = new Response(response.body, response);
    result.headers.set('X-Robots-Tag', 'noindex, nofollow');
    return result;
  },
};
