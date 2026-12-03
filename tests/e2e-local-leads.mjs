// LOCAL end-to-end proof: visitor POST -> Pages Function -> PostgREST -> Postgres (hcm_leads) -> notifier.
// Run only against a throwaway local stack (see supabase/README.md). REFUSES any non-loopback URL, so it can never
// write to production.
//   LOCAL_REST_URL=http://127.0.0.1:55480 LOCAL_ANON_KEY=... LOCAL_SERVICE_KEY=... NOTIFIER=<path to lead-notify.mjs> \
//   node tests/e2e-local-leads.mjs
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { onRequest, onRequestPost, onRequestOptions } from '../functions/api/subscribe.js';

const REST = process.env.LOCAL_REST_URL;
const ANON = process.env.LOCAL_ANON_KEY;
const SERVICE = process.env.LOCAL_SERVICE_KEY;
const NOTIFIER = process.env.NOTIFIER;
if (!REST || !ANON || !SERVICE || !NOTIFIER) { console.error('missing LOCAL_REST_URL / LOCAL_ANON_KEY / LOCAL_SERVICE_KEY / NOTIFIER'); process.exit(2); }
if (!['127.0.0.1', 'localhost'].includes(new URL(REST).hostname)) { console.error('REFUSED: not a loopback URL'); process.exit(2); }

let pass = 0, fail = 0;
function check(label, got, want) {
  const ok = typeof want === 'function' ? want(got) : got === want;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}  ->  ${typeof got === 'object' ? JSON.stringify(got) : got}`);
  ok ? pass++ : fail++;
}
const rest = (method, p, key, body, extra = {}) => fetch(`${REST}/rest/v1/${p}`, {
  method, headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Prefer: 'return=minimal', ...extra },
  body: body === undefined ? undefined : JSON.stringify(body),
});
const rows = async () => (await (await rest('GET', 'hcm_leads?select=id,email,source,type,created_at&order=id.asc', SERVICE, undefined, { Prefer: '' })).json());

// ---- A. database-level proof as the anon role (what anyone holding the public key can do) ----
console.log('== A. anon role against PostgREST');
check('start: table empty (service read)', (await rows()).length, 0);
let r = await rest('POST', 'hcm_leads', ANON, { email: 'direct@example.com', source: 'sql-cheatsheet', type: 'lead' });
check('anon valid insert', r.status, 201);
r = await rest('GET', 'hcm_leads?select=*', ANON);
check('anon cannot SELECT', r.status, (s) => s === 401 || s === 403);
r = await rest('PATCH', 'hcm_leads?id=gt.0', ANON, { email: 'hacked@example.com' });
check('anon cannot UPDATE', r.status, (s) => s === 401 || s === 403);
r = await rest('DELETE', 'hcm_leads?id=gt.0', ANON);
check('anon cannot DELETE', r.status, (s) => s === 401 || s === 403);
r = await rest('POST', 'hcm_leads', ANON, { email: 'x@example.com', created_at: '2000-01-01T00:00:00Z' });
check('anon cannot set created_at', r.status, (s) => s === 401 || s === 403);
r = await rest('POST', 'hcm_leads', ANON, { email: 'x@example.com', id: 999 });
check('anon cannot set id', r.status, (s) => s === 401 || s === 403 || s === 400);
r = await rest('POST', 'hcm_leads', ANON, { email: 'x@example.com' }, { Prefer: 'return=representation' });
check('anon cannot read back via return=representation', r.status, (s) => s === 401 || s === 403);
for (const [label, body] of [
  ['bad email (no @)', { email: 'nope' }],
  ['email with newline', { email: 'a@b.co\nBcc: x@y.z' }],
  ['email 255 chars', { email: 'a'.repeat(250) + '@b.co' }],
  ['source with spaces/caps', { email: 'a@b.co', source: 'Bad Source' }],
  ['source 65 chars', { email: 'a@b.co', source: 'a'.repeat(65) }],
  ['type outside whitelist', { email: 'a@b.co', type: 'admin' }],
  ['missing email', { source: 'x' }],
]) {
  r = await rest('POST', 'hcm_leads', ANON, body);
  check(`rejected: ${label} (400 constraint or 401 RLS check)`, r.status, (s) => s === 400 || s === 401);
}
check('only the one valid row exists after A', (await rows()).length, 1);

// ---- B. the real Pages Function behind a real HTTP server ----
console.log('== B. Pages Function over HTTP (visitor submit)');
const hookCalls = [];
const hook = http.createServer((q, s) => { let d = ''; q.on('data', (c) => d += c); q.on('end', () => { hookCalls.push(d); s.statusCode = 204; s.end(); }); }).listen(0, '127.0.0.1');
await new Promise((r) => hook.once('listening', r));
const hookUrl = () => `http://127.0.0.1:${hook.address().port}/hook`;
let env = { SUPABASE_URL: REST, SUPABASE_ANON_KEY: ANON };
const site = http.createServer(async (q, s) => {
  let d = ''; for await (const c of q) d += c;
  const request = new Request('http://hcm-tables.local/api/subscribe', { method: q.method, headers: { 'Content-Type': 'application/json' }, body: ['GET', 'HEAD'].includes(q.method) ? undefined : d });
  const ctx = { request, env, waitUntil: (p) => p.catch(() => {}) };
  const fn = q.method === 'POST' ? onRequestPost : q.method === 'OPTIONS' ? onRequestOptions : onRequest;
  const out = await fn(ctx);
  s.statusCode = out.status; out.headers.forEach((v, k) => s.setHeader(k, v)); s.end(Buffer.from(await out.arrayBuffer()));
}).listen(0, '127.0.0.1');
await new Promise((r) => site.once('listening', r));
const post = async (body, method = 'POST') => {
  const res = await fetch(`http://127.0.0.1:${site.address().port}/api/subscribe`, { method, headers: { 'Content-Type': 'application/json' }, body: method === 'POST' ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined });
  return { status: res.status, data: await res.json().catch(() => null) };
};

let o = await post({ email: 'Visitor@Example.com', source: 'sql-cheatsheet', type: 'lead' });
check('visitor submit returns ok', o, (v) => v.status === 200 && v.data.ok === true);
let all = await rows();
check('lead is stored', all.map((x) => x.email), (v) => v.includes('Visitor@Example.com'));
o = await post({ email: 'buyer@example.com', source: 'hcm-cookbook-197', type: 'purchase' });
check('purchase submit ok + stored with type', (await rows()).filter((x) => x.email === 'buyer@example.com').map((x) => x.type), (v) => v.length === 1 && v[0] === 'purchase');
o = await post({ email: 'slugfix@example.com', source: 'Evil Source!!', type: 'weird' });
check('odd source/type normalised not rejected', (await rows()).filter((x) => x.email === 'slugfix@example.com').map((x) => `${x.source}/${x.type}`), (v) => v.length === 1 && v[0] === 'unknown/lead');
const before = (await rows()).length;
o = await post({ email: 'bot@example.com', hp: 'http://spam.example' });
check('honeypot gets fake ok', o, (v) => v.status === 200 && v.data.ok === true);
check('honeypot saves nothing', (await rows()).length, before);
o = await post({ email: 'not-an-email' });
check('invalid email -> 400, nothing saved', [o.status, (await rows()).length], (v) => v[0] === 400 && v[1] === before);
o = await post('{bad json');
check('bad JSON -> 400', o.status, 400);
o = await post({ email: 'a@b.co', pad: 'x'.repeat(3000) });
check('oversize -> 413', o.status, 413);
o = await post(null, 'GET'); check('GET -> 405', o.status, 405);
env = { SUPABASE_URL: REST, SUPABASE_ANON_KEY: ANON + 'broken' };
o = await post({ email: 'wrongkey@example.com' });
check('wrong key -> 502 (never fake success)', [o.status, o.data?.ok], (v) => v[0] === 502 && v[1] === undefined);
env = { SUPABASE_URL: 'http://127.0.0.1:1', SUPABASE_ANON_KEY: ANON };
o = await post({ email: 'down@example.com' });
check('database unreachable -> 502', o.status, 502);
env = {};
o = await post({ email: 'noenv@example.com' });
check('missing env -> 503', o.status, 503);
check('none of the failed submits were saved', (await rows()).filter((x) => /wrongkey|down@|noenv|bot@|not-an/.test(x.email)).length, 0);
env = { SUPABASE_URL: REST, SUPABASE_ANON_KEY: ANON, LEADS_WEBHOOK_URL: hookUrl() };
o = await post({ email: 'withhook@example.com', source: 'home' });
await new Promise((res) => setTimeout(res, 300));
check('webhook copy sent when configured', [o.status, hookCalls.length], (v) => v[0] === 200 && v[1] === 1);
env = { SUPABASE_URL: REST, SUPABASE_ANON_KEY: ANON, LEADS_WEBHOOK_URL: 'http://127.0.0.1:1/dead' };
o = await post({ email: 'deadhook@example.com' });
check('dead webhook does not break a saved lead', [o.status, (await rows()).some((x) => x.email === 'deadhook@example.com')], (v) => v[0] === 200 && v[1] === true);
hook.close(); site.close();

// ---- C. notifier ----
console.log('== C. notifier (lead-notify.mjs)');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'leadnotify-'));
const envFile = path.join(tmp, 'hcm-leads.env');
fs.writeFileSync(envFile, `SUPABASE_URL=${REST}\nSUPABASE_SERVICE_ROLE_KEY=${SERVICE}\n`);
const outLog = path.join(tmp, 'alerts.log');
const okAlert = path.join(tmp, 'alert-ok.sh'); fs.writeFileSync(okAlert, `#!/bin/sh\nprintf '%s\\n----\\n' "$1" >> "${outLog.replace(/\\/g, '/')}"\n`, { mode: 0o755 });
const badAlert = path.join(tmp, 'alert-bad.sh'); fs.writeFileSync(badAlert, '#!/bin/sh\nexit 3\n', { mode: 0o755 });
const state = path.join(tmp, 'state.json');
const run = (alert, ...a) => spawnSync(process.execPath, [NOTIFIER, 'hcm-leads', ...a], { encoding: 'utf8', env: { ...process.env, LEAD_NOTIFY_ENV: envFile, LEAD_NOTIFY_STATE: state, LEAD_NOTIFY_ALERT: alert } });
const total = (await rows()).length;
let n = run(okAlert, '--dry-run');
check('dry-run lists all rows and formats alerts', [n.status, /(\d+) new after id 0 \(dry run\)/.exec(n.stdout)?.[1], n.stdout.includes('New HCM Tables lead'), n.stdout.includes('Email: direct@example.com')], (v) => v[0] === 0 && Number(v[1]) === total && v[2] && v[3]);
check('dry-run sent nothing and saved no state', [fs.existsSync(outLog), fs.existsSync(state)], (v) => !v[0] && !v[1]);
check('dry-run output has no key material', n.stdout.includes(SERVICE) || n.stderr.includes(SERVICE), false);
n = run(badAlert);
check('failing alert -> non-zero exit, cursor NOT advanced', [n.status !== 0, fs.existsSync(state)], (v) => v[0] && !v[1]);
n = run(okAlert);
const sent = fs.readFileSync(outLog, 'utf8').split('----\n').filter(Boolean);
check('real run sends one alert per row', sent.length, total);
check('purchase alert is labelled', sent.some((m) => m.includes('PURCHASE interest') && m.includes('buyer@example.com')), true);
check('cursor advanced to last row', JSON.parse(fs.readFileSync(state, 'utf8')).lastId, (await rows()).at(-1).id);
n = run(okAlert);
check('second run finds nothing new', [/(\d+) new after/.exec(n.stdout)?.[1], fs.readFileSync(outLog, 'utf8').split('----\n').filter(Boolean).length], (v) => v[0] === '0' && v[1] === total);
await rest('POST', 'hcm_leads', ANON, { email: 'late@example.com', source: 'home', type: 'lead' });
n = run(okAlert);
check('a new lead after the cursor is alerted exactly once', fs.readFileSync(outLog, 'utf8').split('----\n').filter(Boolean).length, total + 1);
check('control characters in a field cannot reach the alert text', run(okAlert, '--dry-run').stdout.includes('\u0007'), false);
fs.rmSync(tmp, { recursive: true, force: true });

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
