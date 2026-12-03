/**
 * CF Pages Function: /api/subscribe
 * POST: validate an email lead and forward it to a Discord-style webhook.
 *
 * Env vars (set in CF Pages project settings):
 *   LEADS_WEBHOOK_URL - webhook that receives new leads (never returned to the client)
 *
 * Mirrors api/subscribe.js (Vercel). hcm-tables.com is served by Cloudflare Pages,
 * which does not run the Vercel /api/*.js functions, so this file is what production uses.
 */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_BODY_CHARS = 2048;
const MAX_EMAIL = 254;
const MAX_FIELD = 64;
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

// Strip control characters and cap length for values forwarded to the webhook.
function clean(value, fallback) {
  if (typeof value !== 'string') return fallback;
  const v = value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, MAX_FIELD);
  return v || fallback;
}

export async function onRequestPost(context) {
  const { request, env } = context;

  const webhookUrl = env && env.LEADS_WEBHOOK_URL;
  if (!webhookUrl) {
    // Fail loudly: a lead form that accepts input and drops it is worse than an error.
    console.error('[subscribe] LEADS_WEBHOOK_URL is not set');
    return json({ error: 'Signup is temporarily unavailable.' }, 503);
  }

  let raw;
  try {
    raw = await request.text();
  } catch (_) {
    return json({ error: 'Invalid request body' }, 400);
  }
  if (raw.length > MAX_BODY_CHARS) return json({ error: 'Request too large' }, 413);

  let body;
  try {
    body = JSON.parse(raw);
  } catch (_) {
    return json({ error: 'Invalid JSON' }, 400);
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return json({ error: 'Invalid JSON' }, 400);
  }

  const email = typeof body.email === 'string' ? body.email.trim() : '';
  if (!email || !EMAIL_RE.test(email)) return json({ error: 'Valid email required' }, 400);
  if (email.length > MAX_EMAIL) return json({ error: 'Email too long' }, 400);

  const source = clean(body.source, 'unknown');
  const type = ALLOWED_TYPES.includes(body.type) ? body.type : 'lead';

  const payload = {
    content: null,
    // Empty allowed_mentions so user-supplied text can never ping anyone.
    allowed_mentions: { parse: [] },
    embeds: [{
      title: type === 'purchase' ? 'Purchase Interest' : 'New Lead',
      color: type === 'purchase' ? 0xe05a2b : 0x60a5fa,
      fields: [
        { name: 'Email', value: email, inline: true },
        { name: 'Source', value: source, inline: true },
        { name: 'Type', value: type, inline: true },
      ],
      timestamp: new Date().toISOString(),
    }],
  };

  try {
    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      console.error('[subscribe] webhook responded ' + res.status);
      return json({ error: 'Could not save your signup. Please try again.' }, 502);
    }
  } catch (_) {
    console.error('[subscribe] webhook request failed');
    return json({ error: 'Could not save your signup. Please try again.' }, 502);
  }

  return json({ ok: true });
}

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: CORS });
}

// Any other method (GET, PUT, DELETE...) gets a JSON 405, not the HTML page.
export async function onRequest() {
  return json({ error: 'Method not allowed' }, 405, { Allow: 'POST, OPTIONS' });
}
