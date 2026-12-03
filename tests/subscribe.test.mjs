import { test } from 'node:test';
import assert from 'node:assert/strict';
import { onRequestPost, onRequest, onRequestOptions } from '../functions/api/subscribe.js';

const HOOK = 'https://discord.example/api/webhooks/SECRET-TOKEN';

function req(body, raw) {
  return new Request('https://hcm-tables.com/api/subscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: raw !== undefined ? raw : JSON.stringify(body),
  });
}

async function run(body, { env = { LEADS_WEBHOOK_URL: HOOK }, fetchImpl, raw } = {}) {
  const calls = [];
  const orig = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    calls.push({ url, init });
    return fetchImpl ? fetchImpl(url, init) : new Response(null, { status: 204 });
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

test('valid signup posts to webhook and returns JSON ok', async () => {
  const { res, calls, data } = await run({ email: 'a@b.co', source: 'home', type: 'purchase' });
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /application\/json/);
  assert.deepEqual(data, { ok: true });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, HOOK);
  const sent = JSON.parse(calls[0].init.body);
  assert.equal(sent.embeds[0].fields[0].value, 'a@b.co');
  assert.equal(sent.embeds[0].fields[2].value, 'purchase');
  assert.deepEqual(sent.allowed_mentions, { parse: [] });
});

test('never echoes the webhook URL', async () => {
  const outs = [
    await run({ email: 'a@b.co' }),
    await run({ email: 'a@b.co' }, { fetchImpl: () => new Response('x', { status: 500 }) }),
    await run({ email: 'a@b.co' }, { fetchImpl: () => { throw new Error(HOOK); } }),
  ];
  for (const out of outs) assert.ok(!JSON.stringify(out.data).includes('SECRET-TOKEN'));
});

test('rejects bad or missing email', async () => {
  for (const email of [undefined, '', 'nope', 'a@b', 123, 'x'.repeat(250) + '@b.co']) {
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

test('bounds source and whitelists type', async () => {
  const source = 'y'.repeat(30) + '\n@everyone' + 'z'.repeat(100);
  const { calls } = await run({ email: 'a@b.co', source, type: 'evil' });
  const f = JSON.parse(calls[0].init.body).embeds[0].fields;
  assert.ok(f[1].value.length <= 64);
  assert.ok(!f[1].value.includes('\n'));
  assert.equal(f[2].value, 'lead');
});

test('missing env var returns 503 JSON, no fetch', async () => {
  const { res, calls, data } = await run({ email: 'a@b.co' }, { env: {} });
  assert.equal(res.status, 503);
  assert.ok(data.error);
  assert.equal(calls.length, 0);
});

test('webhook failure surfaces as 502 JSON', async () => {
  const bad = await run({ email: 'a@b.co' }, { fetchImpl: () => new Response('', { status: 500 }) });
  assert.equal(bad.res.status, 502);
  const thrown = await run({ email: 'a@b.co' }, { fetchImpl: () => { throw new Error('boom'); } });
  assert.equal(thrown.res.status, 502);
});

test('other methods get JSON 405; OPTIONS gets 204', async () => {
  const res = await onRequest({ request: new Request('https://hcm-tables.com/api/subscribe') });
  assert.equal(res.status, 405);
  assert.equal(res.headers.get('allow'), 'POST, OPTIONS');
  assert.deepEqual(await res.json(), { error: 'Method not allowed' });
  assert.equal((await onRequestOptions()).status, 204);
});
