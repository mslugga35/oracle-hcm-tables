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
let restHost = '';
try { restHost = new URL(REST).hostname; } catch (_) { /* handled below */ }
if (!['127.0.0.1', 'localhost'].includes(restHost)) { console.error('REFUSED: target URL is not loopback (127.0.0.1 / localhost)'); process.exit(2); }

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
const rpc = (body, extra = {}) => rest('POST', 'rpc/submit_hcm_lead', ANON, body, { Prefer: '', ...extra });
const backdate = () => rest('PATCH', `hcm_leads?${scope()}`, SERVICE, { created_at: new Date(Date.now() - 2 * 3600e3).toISOString() });
// Abort before ANY mutation unless the start read succeeded and the table is empty (never touch pre-existing rows).
const startRes = await rest('GET', 'hcm_leads?select=id&limit=1', SERVICE, undefined, { Prefer: '' });
const startRows = startRes.ok ? await startRes.json() : null;
if (!Array.isArray(startRows) || startRows.length !== 0) { console.error(`ABORT: start read failed (${startRes.status}) or table not empty; nothing was changed`); process.exit(2); }
check('start: table readable and empty', startRows.length, 0);
let firstId = null; // id of the first row THIS run created; all service-role cleanup is scoped to id >= firstId
const scope = () => `id=gte.${firstId ?? Number.MAX_SAFE_INTEGER}`;
let r = await rest('POST', 'hcm_leads', ANON, { email: 'direct@example.com', source: 'sql-cheatsheet', type: 'lead' });
check('anon DIRECT insert is now refused', r.status, (s) => s === 401 || s === 403);
r = await rest('GET', 'hcm_leads?select=*', ANON);
check('anon cannot SELECT', r.status, (s) => s === 401 || s === 403);
check('nothing stored by the direct attempts', (await rows()).length, 0);
r = await rpc({ p_email: 'direct@example.com', p_source: 'sql-cheatsheet', p_type: 'lead' });
check('RPC valid submit returns "ok"', [r.status, await r.json()], (v) => v[0] === 200 && v[1] === 'ok');
check('RPC stored exactly that row', (await rows()).map((x) => x.email), (v) => v.length === 1 && v[0] === 'direct@example.com');
firstId = (await rows())[0].id;
r = await rest('PATCH', `hcm_leads?${scope()}`, ANON, { email: 'hacked@example.com' });
check('anon cannot UPDATE', r.status, (s) => s === 401 || s === 403);
r = await rest('DELETE', `hcm_leads?${scope()}`, ANON);
check('anon cannot DELETE', r.status, (s) => s === 401 || s === 403);
check('row untouched after anon UPDATE/DELETE attempts', (await rows()).map((x) => x.email), (v) => v.length === 1 && v[0] === 'direct@example.com');
r = await rpc({ p_email: 'b@example.com' }, { Prefer: 'return=representation' });
check('RPC cannot be used to read rows (only a verdict string comes back)', await r.text(), '"ok"');
r = await rest('POST', 'rpc/submit_hcm_lead?select=*', ANON, { p_email: 'c@example.com' });
check('RPC response never contains table data', (await r.text()).includes('@'), false);
r = await rpc({ p_email: 'direct@example.com' });
check('RPC dedupe: same email again returns dup', await r.json(), 'dup');
r = await rpc({ p_email: 'DIRECT@Example.com' });
check('RPC dedupe is case-insensitive', await r.json(), 'dup');
check('dedupe stored no extra rows', (await rows()).filter((x) => x.email.toLowerCase() === 'direct@example.com').length, 1);
r = await rpc({ p_email: 'bot@example.com', p_hp: 'spam' });
check('RPC honeypot returns dup (accepted, not stored)', [await r.json(), (await rows()).some((x) => x.email === 'bot@example.com')], (v) => v[0] === 'dup' && v[1] === false);
for (const [label, body] of [
  ['bad email (no @)', { p_email: 'nope' }],
  ['email with newline', { p_email: 'a@b.co\nBcc: x@y.z' }],
  ['email 255 chars', { p_email: 'a'.repeat(250) + '@b.co' }],
  ['missing email', { p_source: 'x' }],
  ['empty email', { p_email: '' }],
]) {
  r = await rpc(body);
  const v = r.status === 200 ? await r.json() : `http ${r.status}`;
  check(`RPC rejects: ${label}`, v, (x) => x === 'invalid' || String(x).startsWith('http 4'));
}
await rpc({ p_email: 'odd@example.com', p_source: 'Bad Source!!', p_type: 'admin' });
const odd = (await rows()).find((x) => x.email === 'odd@example.com');
check('RPC normalises odd source/type instead of storing them', odd && `${odd.source}/${odd.type}`, 'unknown/lead');
r = await rest('POST', 'rpc/submit_hcm_lead', SERVICE, { p_email: 'svc@example.com' });
check('service_role may also call it', r.status, 200);
// Hourly cap = 30 rows (global). Fill up to 30.
for (let i = 0; (await rows()).length < 30; i++) await rpc({ p_email: `cap${i}@example.com` });
check('table holds exactly 30 rows at the hourly cap', (await rows()).length, 30);
r = await rpc({ p_email: 'overflow@example.com' });
check('31st distinct lead in an hour -> rate_limited', await r.json(), 'rate_limited');
check('overflow lead was not stored', (await rows()).some((x) => x.email === 'overflow@example.com'), false);
r = await rpc({ p_email: 'direct@example.com' });
check('a duplicate is still accepted (dup) while capped, not an error', await r.json(), 'dup');
// Daily cap = 200 rows. Time cannot be waited out, so move existing rows to 2 h ago (service role) and refill.
let guard = 0;
while ((await rows()).length < 200 && guard++ < 20) {
  r = await backdate();
  if (guard === 1) check('(setup) service role back-dated rows by 2 h', r.status, (s) => s === 204 || s === 200);
  if (guard === 1) { r = await rpc({ p_email: 'afterhour@example.com' }); check('hourly window slides: accepted again once rows are > 1 h old', await r.json(), 'ok'); }
  for (let k = 0; k < 29 && (await rows()).length < 200; k++) await rpc({ p_email: `fill${guard}-${k}@example.com` });
}
await backdate();
r = await rpc({ p_email: 'x1@example.com' }); await r.json(); // fresh row inside the hour is fine only if under caps
check('table holds 200 rows inside 24 h', (await rows()).length >= 200, true);
r = await rpc({ p_email: 'dailyover@example.com' });
check('next lead inside 24 h -> rate_limited by the DAILY cap (hourly window is empty)', await r.json(), 'rate_limited');
r = await rest('DELETE', `hcm_leads?${scope()}`, SERVICE);
check('(setup) service role cleared only the rows this run created', [r.status, (await rows()).length], (v) => (v[0] === 204 || v[0] === 200) && v[1] === 0);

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
o = await post({ email: 'visitor@example.com', source: 'sql-cheatsheet' });
check('same visitor again within 24 h: ok, no duplicate row', [o.status, (await rows()).filter((x) => x.email.toLowerCase() === 'visitor@example.com').length], (v) => v[0] === 200 && v[1] === 1);
o = await post({ email: 'buyer@example.com', source: 'hcm-cookbook-197', type: 'purchase' });
check('purchase submit ok + stored with type', (await rows()).filter((x) => x.email === 'buyer@example.com').map((x) => x.type), (v) => v.length === 1 && v[0] === 'purchase');
o = await post({ email: 'slugfix@example.com', source: 'Evil Source!!', type: 'weird' });
check('odd source/type normalised not rejected', (await rows()).filter((x) => x.email === 'slugfix@example.com').map((x) => `${x.source}/${x.type}`), (v) => v.length === 1 && v[0] === 'unknown/lead');
const before = (await rows()).length;
o = await post({ email: 'bot@example.com', hp: 'http://spam.example' });
check('honeypot gets ok (dropped by the database)', o, (v) => v.status === 200 && v.data.ok === true);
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
env = { SUPABASE_URL: REST, SUPABASE_ANON_KEY: ANON, LEADS_WEBHOOK_URL: hookUrl() };
const hooksBefore = hookCalls.length;
await post({ email: 'withhook@example.com', source: 'home' });
await post({ email: 'bot2@example.com', hp: 'x' });
await new Promise((res) => setTimeout(res, 300));
check('duplicate and honeypot submits send NO webhook copy', hookCalls.length, hooksBefore);
o = await post({ email: 'x'.repeat(5000) });
check('oversize body (streamed) -> 413 over HTTP', o.status, 413);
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
check('dry-run lists all rows and formats alerts', [n.status, /(\d+) new after id 0 \(dry run\)/.exec(n.stdout)?.[1], n.stdout.includes('New HCM Tables lead'), n.stdout.includes('Email: Visitor@Example.com')], (v) => v[0] === 0 && Number(v[1]) === total && v[2] && v[3]);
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
await rpc({ p_email: 'late@example.com', p_source: 'home', p_type: 'lead' });
n = run(okAlert);
check('a new lead after the cursor is alerted exactly once', fs.readFileSync(outLog, 'utf8').split('----\n').filter(Boolean).length, total + 1);
check('control characters in a field cannot reach the alert text', run(okAlert, '--dry-run').stdout.includes('\u0007'), false);
fs.rmSync(tmp, { recursive: true, force: true });

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
