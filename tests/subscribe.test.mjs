import { test } from 'node:test';
import assert from 'node:assert/strict';
import { onRequestPost, onRequest, onRequestOptions } from '../functions/api/subscribe.js';

const HOOK = 'https://discord.example/api/webhooks/SECRET-TOKEN';
const SUPA = 'https://proj.supabase.example';
const KEY = 'ANON-KEY-VALUE';
const ENV = { SUPABASE_URL: SUPA, SUPABASE_ANON_KEY: KEY };

function req(body, raw) {
  return new Request('https://hcm-tables.com/api/subscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: raw !== undefined ? raw : JSON.stringify(body),
  });
}

// fetchImpl(url, init) is called for BOTH the Supabase insert and the optional webhook.
async function run(body, { env = ENV, fetchImpl, raw } = {}) {
  const calls = [];
  const orig = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    calls.push({ url, init });
    if (fetchImpl) return fetchImpl(url, init);
    return url.startsWith(SUPA) ? new Response('"ok"', { status: 200 }) : new Response(null, { status: 204 });
  };
  const origErr = console.error;
  console.error = () => {};
  try {
    const res = await onRequestPost({ request: req(body, raw), env });
    return { res, calls, data: await res.json() };
  } finally {
    globalThis.fetch = orig;
    console.error = origErr;
  }
}

test('valid signup calls the submit_hcm_lead RPC and returns ok', async () => {
  const { res, calls, data } = await run({ email: ' a@b.co ', source: 'Home', type: 'purchase' });
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /application\/json/);
  assert.deepEqual(data, { ok: true });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, SUPA + '/rest/v1/rpc/submit_hcm_lead');
  assert.equal(calls[0].init.headers.apikey, KEY);
  assert.deepEqual(JSON.parse(calls[0].init.body), { p_email: 'a@b.co', p_source: 'home', p_type: 'purchase', p_hp: '' });
});

test('success is reported only when the RPC answers "ok"', async () => {
  for (const status of [201, 400, 401, 404, 500]) {
    const { res, data } = await run({ email: 'a@b.co' }, { fetchImpl: () => new Response('"ok"', { status }) });
    assert.equal(res.status, 502, 'status ' + status);
    assert.equal(data.ok, undefined);
  }
  const odd = await run({ email: 'a@b.co' }, { fetchImpl: () => new Response('{"x":1}', { status: 200 }) });
  assert.equal(odd.res.status, 502);
  const thrown = await run({ email: 'a@b.co' }, { fetchImpl: () => { throw new Error(KEY); } });
  assert.equal(thrown.res.status, 502);
});

test('never echoes the anon key, webhook URL or database URL', async () => {
  const env = { ...ENV, LEADS_WEBHOOK_URL: HOOK };
  const outs = [
    await run({ email: 'a@b.co' }, { env }),
    await run({ email: 'a@b.co' }, { env, fetchImpl: () => new Response('x', { status: 500 }) }),
    await run({ email: 'a@b.co' }, { env, fetchImpl: () => { throw new Error(HOOK + KEY + SUPA); } }),
  ];
  for (const out of outs) {
    const s = JSON.stringify(out.data);
    assert.ok(!s.includes('SECRET-TOKEN') && !s.includes(KEY) && !s.includes('supabase.example'));
  }
});

test('RPC verdicts map to HTTP codes: rate_limited 429, invalid 400', async () => {
  const lim = await run({ email: 'a@b.co' }, { fetchImpl: () => new Response('"rate_limited"', { status: 200 }) });
  assert.equal(lim.res.status, 429);
  assert.equal(lim.data.ok, undefined);
  const inv = await run({ email: 'a@b.co' }, { fetchImpl: () => new Response('"invalid"', { status: 200 }) });
  assert.equal(inv.res.status, 400);
});

test('rejects bad or missing email without calling anything', async () => {
  for (const email of [undefined, '', 'nope', 'a@b', 123, 'x'.repeat(250) + '@b.co', 'a@b.co\nBcc: x@y.z']) {
    const { res, calls } = await run({ email });
    assert.equal(res.status, 400, String(email).slice(0, 20));
    assert.equal(calls.length, 0);
  }
});

test('rejects invalid JSON and oversized bodies', async () => {
  assert.equal((await run(null, { raw: '{not json' })).res.status, 400);
  assert.equal((await run(null, { raw: '[]' })).res.status, 400);
  const big = JSON.stringify({ email: 'a@b.co', source: 'x'.repeat(5000) });
  assert.equal((await run(null, { raw: big })).res.status, 413);
});

test('honeypot: hp is passed to the RPC; a dropped lead still shows success but sends no webhook copy', async () => {
  const env = { ...ENV, LEADS_WEBHOOK_URL: HOOK };
  const r = await run({ email: 'bot@b.co', hp: 'http://spam' }, { env, fetchImpl: () => new Response('"dup"', { status: 200 }) });
  assert.equal(r.res.status, 200);
  assert.deepEqual(r.data, { ok: true });
  assert.equal(r.calls.length, 1);
  assert.equal(JSON.parse(r.calls[0].init.body).p_hp, 'http://spam');
  assert.equal(JSON.parse((await run({ email: 'a@b.co' })).calls[0].init.body).p_hp, '');
});

test('duplicate: visitor sees success but the webhook copy is NOT sent', async () => {
  const env = { ...ENV, LEADS_WEBHOOK_URL: HOOK };
  const d = await run({ email: 'a@b.co' }, { env, fetchImpl: () => new Response('"dup"', { status: 200 }) });
  assert.equal(d.res.status, 200);
  assert.equal(d.data.ok, true);
  assert.equal(d.calls.length, 1);
});

test('body limit is enforced while reading (stream cancelled), not after', async () => {
  let pulled = 0, cancelled = false;
  const stream = new ReadableStream({
    pull(c) { pulled++; c.enqueue(new TextEncoder().encode('x'.repeat(1000))); },
    cancel() { cancelled = true; },
  });
  const request = new Request('https://hcm-tables.com/api/subscribe', { method: 'POST', body: stream, duplex: 'half' });
  const res = await onRequestPost({ request, env: ENV });
  assert.equal(res.status, 413);
  assert.equal(cancelled, true);
  assert.ok(pulled <= 5, 'pulled ' + pulled);
  // declared content-length over the cap is refused without reading
  const big = new Request('https://hcm-tables.com/api/subscribe', { method: 'POST', headers: { 'content-length': '999999' }, body: '{}' });
  assert.equal((await onRequestPost({ request: big, env: ENV })).status, 413);
});

test('source is a bounded slug and type is whitelisted', async () => {
  const bad = await run({ email: 'a@b.co', source: 'y'.repeat(30) + '\n@everyone' + 'z'.repeat(100), type: 'evil' });
  assert.deepEqual(JSON.parse(bad.calls[0].init.body), { p_email: 'a@b.co', p_source: 'unknown', p_type: 'lead', p_hp: '' });
  const good = await run({ email: 'a@b.co', source: 'hcm-cookbook-197', type: 'purchase' });
  assert.equal(JSON.parse(good.calls[0].init.body).p_source, 'hcm-cookbook-197');
});

test('missing Supabase env returns 503 JSON, no fetch', async () => {
  for (const env of [{}, { SUPABASE_URL: SUPA }, { SUPABASE_ANON_KEY: KEY }, { LEADS_WEBHOOK_URL: HOOK }]) {
    const { res, calls, data } = await run({ email: 'a@b.co' }, { env });
    assert.equal(res.status, 503);
    assert.ok(data.error);
    assert.equal(calls.length, 0);
  }
});

test('optional webhook copy: sent after save, failure never changes the result', async () => {
  const env = { ...ENV, LEADS_WEBHOOK_URL: HOOK };
  const ok = await run({ email: 'a@b.co', source: 'home', type: 'purchase' }, { env });
  assert.equal(ok.res.status, 200);
  assert.equal(ok.calls.length, 2);
  assert.equal(ok.calls[1].url, HOOK);
  const sent = JSON.parse(ok.calls[1].init.body);
  assert.equal(sent.embeds[0].fields[0].value, 'a@b.co');
  assert.deepEqual(sent.allowed_mentions, { parse: [] });
  const dead = await run({ email: 'a@b.co' }, { env, fetchImpl: (url) => { if (url === HOOK) throw new Error('down'); return new Response('"ok"', { status: 200 }); } });
  assert.equal(dead.res.status, 200);
  // The webhook is never called when the save failed.
  const failed = await run({ email: 'a@b.co' }, { env, fetchImpl: () => new Response('', { status: 500 }) });
  assert.equal(failed.res.status, 502);
  assert.equal(failed.calls.length, 1);
});

test('other methods get JSON 405; OPTIONS gets 204', async () => {
  const res = await onRequest({ request: new Request('https://hcm-tables.com/api/subscribe') });
  assert.equal(res.status, 405);
  assert.equal(res.headers.get('allow'), 'POST, OPTIONS');
  assert.deepEqual(await res.json(), { error: 'Method not allowed' });
  assert.equal((await onRequestOptions()).status, 204);
});
