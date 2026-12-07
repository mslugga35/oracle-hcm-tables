// CSP / security-header regression tests (task ofzusg).
// Run: node --test tests/
//
// static/_headers is what Cloudflare Pages serves on hcm-tables.com. These tests
// pin the policy, check that every external script the pages load is allowed by
// it (so a new third-party <script> fails here instead of silently in browsers),
// keep vercel.json in sync, and guard the /table/<NAME> deep-link asset paths.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const staticDir = join(root, 'static');

function headersFile() {
  return readFileSync(join(staticDir, '_headers'), 'utf8');
}

function globalHeaders() {
  // The "/*" block: header lines are indented under the path line.
  const lines = headersFile().split(/\r?\n/);
  const out = {};
  let inAll = false;
  for (const line of lines) {
    if (/^\S/.test(line) && !line.startsWith('#')) inAll = line.trim() === '/*';
    else if (inAll && /^\s+\S/.test(line)) {
      const i = line.indexOf(':');
      out[line.slice(0, i).trim().toLowerCase()] = line.slice(i + 1).trim();
    }
  }
  return out;
}

function parseCsp(value) {
  const map = {};
  for (const part of value.split(';')) {
    const tokens = part.trim().split(/\s+/).filter(Boolean);
    if (!tokens.length) continue;
    map[tokens[0].toLowerCase()] = tokens.slice(1);
  }
  return map;
}

// Minimal CSP host-source matcher: scheme://host[:port][/path], with "*." subdomain wildcards
// and path-prefix matching for sources ending in "/".
function allowedBy(sources, urlString) {
  const url = new URL(urlString);
  return sources.some((src) => {
    if (src === "'self'") return url.origin === 'https://hcm-tables.com';
    if (/^[a-z]+:$/.test(src)) return url.protocol === src;
    if (src.startsWith("'")) return false;
    const m = src.match(/^(https?):\/\/([^/]+)(\/.*)?$/);
    if (!m) return false;
    const [, scheme, host, path] = m;
    if (url.protocol !== `${scheme}:`) return false;
    const hostOk = host.startsWith('*.') ? url.host.endsWith(host.slice(1)) : url.host === host;
    if (!hostOk) return false;
    if (!path) return true;
    return path.endsWith('/') ? url.pathname.startsWith(path) : url.pathname === path;
  });
}

function htmlFiles() {
  const top = readdirSync(staticDir).filter((f) => f.endsWith('.html')).map((f) => join(staticDir, f));
  const blogDir = join(staticDir, 'blog');
  const blog = readdirSync(blogDir).filter((f) => f.endsWith('.html')).map((f) => join(blogDir, f));
  return [...top, ...blog];
}

const csp = parseCsp(globalHeaders()['content-security-policy'] || '');

test('_headers sends a CSP and the companion security headers on every path', () => {
  const h = globalHeaders();
  assert.ok(h['content-security-policy'], 'Content-Security-Policy missing from the /* block');
  assert.equal(h['x-content-type-options'], 'nosniff');
  assert.equal(h['x-frame-options'], 'SAMEORIGIN');
  assert.equal(h['referrer-policy'], 'strict-origin-when-cross-origin');
});

test('CSP closes the injection paths unsafe-inline leaves open', () => {
  assert.deepEqual(csp['default-src'], ["'self'"]);
  assert.deepEqual(csp['object-src'], ["'none'"]);
  assert.deepEqual(csp['base-uri'], ["'self'"]);
  assert.deepEqual(csp['frame-ancestors'], ["'self'"]);
  assert.deepEqual(csp['form-action'], ["'self'", 'mailto:', 'https://formspree.io']);
  assert.ok('upgrade-insecure-requests' in csp, 'upgrade-insecure-requests missing');
});

test('CSP has no blanket script/connect/frame sources and no unsafe-eval', () => {
  for (const d of ['script-src', 'connect-src', 'frame-src', 'style-src', 'font-src']) {
    const list = csp[d] || [];
    for (const bad of ['*', 'https:', 'http:', "'unsafe-eval'", 'data:', 'blob:']) {
      assert.ok(!list.includes(bad), `${d} must not contain ${bad}`);
    }
  }
});

test('CSP allows every runtime dependency observed on the live site (2026-11-30)', () => {
  const need = {
    'script-src': [
      'https://unpkg.com/lucide@0.344.0/dist/umd/lucide.min.js',
      'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-4971966903803570',
      'https://pagead2.googlesyndication.com/pagead/managed/js/adsense/m202611110101/show_ads_impl_fy2021.js',
      'https://www.googletagmanager.com/gtag/js?id=G-NSN2JWG98H',
      'https://plausible.io/js/script.js',
      'https://outgoing-oyster-428.convex.site/api/harbor-seo.js?siteId=x',
      'https://static.cloudflareinsights.com/beacon.min.js/v123',
    ],
    'connect-src': [
      'https://www.google-analytics.com/g/collect?v=2',
      'https://region1.google-analytics.com/g/collect',
      'https://ep1.adtrafficquality.google/getconfig/sodar',
      'https://plausible.io/api/event',
      'https://cloudflareinsights.com/cdn-cgi/rum',
      'https://hcm-tables.com/data/tables/PER_ALL_PEOPLE_F.json',
    ],
    'frame-src': ['https://googleads.g.doubleclick.net/pagead/ads', 'https://tpc.googlesyndication.com/sodar/x.html'],
    'font-src': ['https://fonts.gstatic.com/s/inter/v20/x.woff2'],
    'style-src': ['https://fonts.googleapis.com/css2?family=Inter'],
    'img-src': ['https://outgoing-oyster-428.convex.cloud/api/storage/abc'],
  };
  for (const [directive, urls] of Object.entries(need)) {
    for (const u of urls) assert.ok(allowedBy(csp[directive] || [], u), `${directive} blocks ${u}`);
  }
});

test('every external <script src> in static/ pages is allowed by script-src', () => {
  const blocked = [];
  for (const file of htmlFiles()) {
    const html = readFileSync(file, 'utf8');
    for (const m of html.matchAll(/<script\b[^>]*\bsrc="(https?:\/\/[^"]+)"/gi)) {
      if (!allowedBy(csp['script-src'], m[1])) blocked.push(`${file.slice(staticDir.length)}: ${m[1]}`);
    }
  }
  assert.deepEqual(blocked, []);
});

test('CSP rejects origins nothing on the site uses', () => {
  assert.ok(!allowedBy(csp['script-src'], 'https://evil.example.com/x.js'));
  assert.ok(!allowedBy(csp['script-src'], 'https://unpkg.com/some-other-package@1.0.0/index.js'));
  assert.ok(!allowedBy(csp['script-src'], 'https://js.stripe.com/v3/'), 'Stripe.js is not used; keep it out');
  assert.ok(!allowedBy(csp['connect-src'], 'https://evil.example.com/collect'));
  assert.ok(!allowedBy(csp['frame-src'], 'https://evil.example.com/'));
});

test('vercel.json carries the same CSP as _headers (previews match production)', () => {
  const vj = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8'));
  const all = vj.headers.find((b) => b.source === '/(.*)').headers;
  const get = (k) => (all.find((x) => x.key.toLowerCase() === k) || {}).value;
  assert.equal(get('content-security-policy'), globalHeaders()['content-security-policy']);
  assert.equal(get('x-frame-options'), 'SAMEORIGIN');
});

test('CSP uses only known directive names (a typo silently disables a directive)', () => {
  const known = new Set(['default-src', 'script-src', 'style-src', 'font-src', 'img-src', 'connect-src', 'frame-src',
    'object-src', 'base-uri', 'form-action', 'frame-ancestors', 'upgrade-insecure-requests', 'media-src', 'worker-src',
    'manifest-src', 'child-src', 'report-uri', 'report-to']);
  for (const d of Object.keys(csp)) assert.ok(known.has(d), `unknown CSP directive "${d}"`);
  // Cloudflare Pages ignores header lines over 2000 characters.
  assert.ok(globalHeaders()['content-security-policy'].length < 1900, 'CSP line too close to the 2000-char _headers limit');
});

test('no SRI integrity= on third-party scripts that change without notice (gtag, AdSense, Plausible)', () => {
  // obiee-federation-subject-area-conflicts and obiee-subquery-joins-otbi shipped invented sha384
  // values; the browser refused all three scripts on those pages (2026-11-30).
  const bad = [];
  for (const file of htmlFiles()) {
    for (const m of readFileSync(file, 'utf8').matchAll(/<script\b[^>]*>/gi)) {
      if (/integrity=/i.test(m[0]) && /googletagmanager|googlesyndication|plausible\.io/.test(m[0])) {
        bad.push(file.slice(staticDir.length));
      }
    }
  }
  assert.deepEqual(bad, []);
});

test('SPA assets use root-absolute paths so /table/<NAME> deep links load', () => {
  // Under /table/X a relative "data/..." resolves to /table/data/..., which the
  // Pages SPA fallback answers with index.html: JSON parse fails ("Table Not Found")
  // and webmcp.js is refused under nosniff (text/html MIME).
  for (const f of ['index.html', 'webmcp.js']) {
    const src = readFileSync(join(staticDir, f), 'utf8');
    assert.doesNotMatch(src, /fetch\(\s*['"`]data\//, `${f} has a relative data/ fetch`);
    assert.doesNotMatch(src, /<script[^>]+src="(?!\/|https?:)[^"]+"/, `${f} has a relative <script src>`);
  }
});

test('Formspree forms and fetches are allowed (oracle-hcm-consultants form, otbi-template-pack fetch)', () => {
  const csp = parseCsp(globalHeaders()['content-security-policy']);
  assert.ok(csp['form-action'].includes('https://formspree.io'), 'form-action must allow formspree');
  assert.ok(csp['connect-src'].includes('https://formspree.io'), 'connect-src must allow formspree');
});
