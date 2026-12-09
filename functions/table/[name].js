/**
 * CF Pages Function: GET /table/<NAME>  (task pd3mzg, website program 3.4)
 *
 * Serves the SPA shell with the table's own title, description, canonical and
 * column list already in the HTML, so crawlers that don't run JavaScript see a
 * real page instead of a copy of the homepage. Logic lives in lib/table-seo.mjs.
 *
 * - Known table  -> 200, rewritten HTML.
 * - Unknown name -> 404 with the SPA shell (it shows "Table Not Found"); before
 *   this, unknown names were a soft 200.
 * - Any failure (asset fetch, template no longer matches) -> fall through to the
 *   unmodified static response, i.e. exactly today's behaviour.
 */
import { isValidTableName, renderTablePage } from '../../lib/table-seo.mjs';

// Start from the shell's own headers so static/_headers (CSP, frame-ancestors,
// nosniff...) still applies to these responses.
function htmlHeaders(from) {
  const h = new Headers(from);
  h.set('content-type', 'text/html; charset=utf-8');
  h.set('cache-control', 'public, max-age=3600');
  h.delete('content-length');
  h.delete('etag');
  h.delete('content-encoding');
  h.delete('transfer-encoding');
  return h;
}

export async function onRequestGet(context) {
  const { request, env } = context;
  // Read the name from the raw path and decode exactly once (route params may
  // already be decoded; decoding them again would accept double-encoded URLs).
  let name;
  try { name = decodeURIComponent(new URL(request.url).pathname.replace(/^\/table\//, '')); } catch { name = ''; }

  try {
    const shellRes = await env.ASSETS.fetch(new URL('/', request.url));
    if (!shellRes.ok) return context.next();
    const shell = await shellRes.text();
    const headers = htmlHeaders(shellRes.headers);

    if (!isValidTableName(name)) return new Response(shell, { status: 404, headers });

    const dataRes = await env.ASSETS.fetch(new URL(`/data/tables/${encodeURIComponent(name)}.json`, request.url));
    // The asset server's SPA fallback answers unknown paths with index.html
    // (200, text/html), so a missing table is "not JSON", not just "not ok".
    const isJson = (dataRes.headers.get('content-type') || '').includes('json');
    if (!dataRes.ok || !isJson) return new Response(shell, { status: 404, headers });

    const table = await dataRes.json();
    if (!table || table.name !== name) return new Response(shell, { status: 404, headers });

    // Column preview size: Pages env var SSR_MAX_COLUMNS (default 15, owner 12-08).
    const html = renderTablePage(shell, table, env.SSR_MAX_COLUMNS);
    if (html === null) return context.next();
    return new Response(html, { status: 200, headers });
  } catch {
    return context.next();
  }
}
