/**
 * CF Pages Function: /api/subscribe
 * POST: validate an email lead and SAVE it to Supabase via the RPC public.submit_hcm_lead (table public.hcm_leads).
 * A new row is what triggers the owner notification (Hetzner poller, see supabase/README.md).
 *
 * Env vars (set in CF Pages project settings; names only, never commit values):
 *   SUPABASE_URL        - project URL, e.g. https://<ref>.supabase.co
 *   SUPABASE_ANON_KEY   - the public (anon) key. It can only EXECUTE submit_hcm_lead (no table access).
 *
 * Mirrors api/subscribe.js (Vercel). hcm-tables.com is served by Cloudflare Pages,
 * which does not run the Vercel /api/*.js functions, so this file is what production uses.
 *
 * Returns { ok: true } ONLY after the database function answered 'ok' (new row, 24 h duplicate and honeypot all look the same to the caller).
 */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SOURCE_RE = /^[a-z0-9][a-z0-9_-]{0,63}$/; // must match the hcm_leads_source_chk constraint
const MAX_BODY_BYTES = 2048;
const MAX_EMAIL = 254;
const ALLOWED_TYPES = ['lead', 'purchase'];

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function json(body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...CORS, ...extra },
  });
}

// Source must be a short slug; anything else is stored as 'unknown' (never rejected, never free text).
function slug(value) {
  const v = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return SOURCE_RE.test(v) ? v : 'unknown';
}

// Read the body with a hard byte cap, stopping (and cancelling the stream) as soon as it is exceeded.
// Returns the text, or null when the body is too large.
async function readLimited(request, max) {
  const declared = Number(request.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > max) return null;
  if (!request.body) return '';
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > max) {
      try { await reader.cancel(); } catch (_) { /* ignore */ }
      return null;
    }
    chunks.push(value);
  }
  const all = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) { all.set(c, off); off += c.byteLength; }
  return new TextDecoder().decode(all);
}

export async function onRequestPost(context) {
  const { request, env } = context;

  const supaUrl = env && env.SUPABASE_URL;
  const supaKey = env && env.SUPABASE_ANON_KEY;
  if (!supaUrl || !supaKey) {
    // Fail loudly: a lead form that accepts input and drops it is worse than an error.
    console.error('[subscribe] SUPABASE_URL / SUPABASE_ANON_KEY is not set');
    return json({ error: 'Signup is temporarily unavailable.' }, 503);
  }

  let raw;
  try {
    raw = await readLimited(request, MAX_BODY_BYTES);
  } catch (_) {
    return json({ error: 'Invalid request body' }, 400);
  }
  if (raw === null) return json({ error: 'Request too large' }, 413);

  let body;
  try {
    body = JSON.parse(raw);
  } catch (_) {
    return json({ error: 'Invalid JSON' }, 400);
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return json({ error: 'Invalid JSON' }, 400);
  }

  // Honeypot: the page adds a hidden field no human fills in. It is passed to the database function, which drops
  // the lead silently, so a bot sees the same success a visitor does and learns nothing.
  const hp = typeof body.hp === 'string' ? body.hp.slice(0, 64) : '';

  const email = typeof body.email === 'string' ? body.email.trim() : '';
  if (!email || !EMAIL_RE.test(email)) return json({ error: 'Valid email required' }, 400);
  if (email.length > MAX_EMAIL) return json({ error: 'Email too long' }, 400);
  if (/[\u0000-\u001f\u007f]/.test(email)) return json({ error: 'Valid email required' }, 400);

  const source = slug(body.source);
  const type = ALLOWED_TYPES.includes(body.type) ? body.type : 'lead';

  // All validation, dedupe and volume caps live in the database function (the anon key is public, so the
  // Function alone cannot enforce them). It returns 'ok' | 'invalid' | 'rate_limited'.
  let result = null;
  try {
    const res = await fetch(String(supaUrl).replace(/\/+$/, '') + '/rest/v1/rpc/submit_hcm_lead', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: supaKey,
        Authorization: 'Bearer ' + supaKey,
      },
      body: JSON.stringify({ p_email: email, p_source: source, p_type: type, p_hp: hp }),
    });
    if (res.status === 200) result = await res.json().catch(() => null);
    else console.error('[subscribe] lead rpc responded ' + res.status);
  } catch (_) {
    console.error('[subscribe] lead rpc request failed');
  }
  if (result === 'rate_limited') return json({ error: 'Too many signups right now. Please try again later.' }, 429);
  if (result === 'invalid') return json({ error: 'Valid email required' }, 400);
  if (result !== 'ok') return json({ error: 'Could not save your signup. Please try again.' }, 502);

  return json({ ok: true });
}

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: CORS });
}

// Any other method (GET, PUT, DELETE...) gets a JSON 405, not the HTML page.
export async function onRequest() {
  return json({ error: 'Method not allowed' }, 405, { Allow: 'POST, OPTIONS' });
}
