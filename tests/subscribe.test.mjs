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
    return new Response(null, { status: url.startsWith(SUPA) ? 201 : 204 });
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

test('valid signup is inserted into hcm_leads with minimal return and returns ok', async () => {
  const { res, calls, data } = await run({ email: ' a@b.co ', source: 'Home', type: 'purchase' });
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /application\/json/);
  assert.deepEqual(data, { ok: true });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, SUPA + '/rest/v1/hcm_leads');
  assert.equal(calls[0].init.headers.Prefer, 'return=minimal');
  assert.equal(calls[0].init.headers.apikey, KEY);
  assert.deepEqual(JSON.parse(calls[0].init.body), { email: 'a@b.co', source: 'home', type: 'purchase' });
});

test('success is reported only when Supabase answers 201', async () => {
  for (const status of [200, 400, 401, 409, 500]) {
    const { res, data } = await run({ email: 'a@b.co' }, { fetchImpl: () => new Response('', { status }) });
    assert.equal(res.status, 502, 'status ' + status);
    assert.equal(data.ok, undefined);
  }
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

test('honeypot: filled field gets a fake ok and nothing is saved or forwarded', async () => {
  const { res, data, calls } = await run({ email: 'bot@b.co', hp: 'http://spam' }, { env: { ...ENV, LEADS_WEBHOOK_URL: HOOK } });
  assert.equal(res.status, 200);
  assert.deepEqual(data, { ok: true });
  assert.equal(calls.length, 0);
  const empty = await run({ email: 'a@b.co', hp: '' });
  assert.equal(empty.calls.length, 1);
});

test('source is a bounded slug and type is whitelisted', async () => {
  const bad = await run({ email: 'a@b.co', source: 'y'.repeat(30) + '\n@everyone' + 'z'.repeat(100), type: 'evil' });
  assert.deepEqual(JSON.parse(bad.calls[0].init.body), { email: 'a@b.co', source: 'unknown', type: 'lead' });
  const good = await run({ email: 'a@b.co', source: 'hcm-cookbook-197', type: 'purchase' });
  assert.equal(JSON.parse(good.calls[0].init.body).source, 'hcm-cookbook-197');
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
  const dead = await run({ email: 'a@b.co' }, { env, fetchImpl: (url) => { if (url === HOOK) throw new Error('down'); return new Response(null, { status: 201 }); } });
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
