/* Serves the stand-alone Sky Force site from the KV store bound as FILES, and counts visits in Analytics Engine, bound as HITS.
   Only the time, event, country and device are kept. No addresses, no names, no visitor ids. */
const TYPE = { html: 'text/html; charset=utf-8', json: 'application/json', webp: 'image/webp', jpg: 'image/jpeg' };
async function hit(req, env) {
  const u = new URL(req.url), e = u.searchParams.get('e');
  if (req.headers.get('origin') !== u.origin || !['open', 'play'].includes(e)) return new Response(null, { status: 400 });
  const device = /Mobi|Android|iPhone|iPad/i.test(req.headers.get('user-agent') || '') ? 'phone' : 'computer';
  env.HITS?.writeDataPoint({ blobs: [e, req.cf?.country || '??', device], doubles: [1], indexes: [e] });
  return new Response(null, { status: 204 });
}
export default {
  async fetch(req, env) {
    if (req.method === 'POST' && new URL(req.url).pathname === '/hit') return hit(req, env);
    if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('Method not allowed', { status: 405 });
    const path = new URL(req.url).pathname.slice(1) || 'index.html', type = TYPE[path.split('.').pop()];
    const page = path === 'index.html';
    const { value, metadata } = type ? await env.FILES.getWithMetadata(path, { type: 'stream', cacheTtl: page ? 60 : 3600 }) : {};
    if (!value) return new Response('הדף לא נמצא', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
    const etag = `W/"${metadata.hash}"`, headers = { 'content-type': type, etag, 'cache-control': page ? 'no-cache' : 'public, max-age=86400', 'x-content-type-options': 'nosniff' };
    if (req.headers.get('if-none-match') === etag) return new Response(null, { status: 304, headers });
    return new Response(req.method === 'HEAD' ? null : value, { headers });
  },
};
