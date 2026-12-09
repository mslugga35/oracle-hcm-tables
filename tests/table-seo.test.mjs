// Server-rendered /table/<NAME> SEO (task pd3mzg). Run: node --test tests/table-seo.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  isValidTableName, renderTablePage, tableTitle, tableDescription, buildTableHtml, REWRITE_ANCHOR_COUNT, SSR_MAX_COLUMNS,
} from '../lib/table-seo.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const staticDir = join(root, 'static');
const indexHtml = readFileSync(join(staticDir, 'index.html'), 'utf8');
const tablesDir = join(staticDir, 'data', 'tables');
const loadTable = (n) => JSON.parse(readFileSync(join(tablesDir, `${n}.json`), 'utf8'));
const { onRequestGet } = await import(pathToFileURL(join(root, 'functions', 'table', '[name].js')).href);

const count = (s, re) => (s.match(re) || []).length;

test('isValidTableName accepts Oracle names, rejects everything else', () => {
  for (const ok of ['PER_ALL_PEOPLE_F', 'ACO_CN_ACCRUED_BALANCES_VX_', 'FND$X#1']) assert.ok(isValidTableName(ok), ok);
  for (const bad of ['', 'a b', '../index', 'X<script>', 'A'.repeat(129), 'PER.F', null, undefined]) {
    assert.equal(isValidTableName(bad), false, String(bad));
  }
});

test('every rewrite anchor matches exactly once in the live template', () => {
  // If this fails, index.html changed shape: update lib/table-seo.mjs. In
  // production the function falls back to the unmodified page, never a broken one.
  const t = loadTable('PER_ALL_PEOPLE_F');
  assert.notEqual(renderTablePage(indexHtml, t), null);
  assert.equal(REWRITE_ANCHOR_COUNT, 13);
});

test('PER_ALL_PEOPLE_F renders its own head and column list', () => {
  const t = loadTable('PER_ALL_PEOPLE_F');
  const html = renderTablePage(indexHtml, t);
  const url = 'https://hcm-tables.com/table/PER_ALL_PEOPLE_F';
  assert.ok(html.includes(`<title>PER_ALL_PEOPLE_F - Oracle Fusion Table Columns | HCM Tables</title>`));
  assert.equal(count(html, /<link rel="canonical"/g), 1);
  assert.ok(html.includes(`<link rel="canonical" href="${url}">`));
  assert.ok(html.includes(`<meta property="og:url" content="${url}">`));
  assert.ok(html.includes(`<meta property="twitter:url" content="${url}">`));
  assert.ok(!html.includes('<link rel="canonical" href="https://hcm-tables.com/">'));
  assert.ok(html.includes('<section class="table-detail active" id="table-detail">'));
  const body = html.slice(html.indexOf('<div id="detail-content">'));
  assert.equal(count(body.slice(0, body.indexOf('</table>')), /<td class="col-name">/g), Math.min(t.columns.length, SSR_MAX_COLUMNS));
  const ld = html.match(/<script type="application\/ld\+json">(\{"@context":"https:\/\/schema.org","@type":"BreadcrumbList".*?)<\/script>/);
  assert.ok(ld, 'breadcrumb JSON-LD present');
  assert.equal(JSON.parse(ld[1]).itemListElement[1].item, url);
  const desc = html.match(/<meta name="description" content="([^"]*)">/)[1];
  assert.match(desc, /^PER_ALL_PEOPLE_F: Oracle Fusion Cloud table/);
  assert.match(desc, new RegExp(`${t.columns.length} columns with data types`));
});

test('raw HTML carries only the first SSR_MAX_COLUMNS columns (full list stays behind the paywall)', () => {
  const t = loadTable('PER_ALL_PEOPLE_F');
  assert.ok(t.columns.length > SSR_MAX_COLUMNS + 5);
  const frag = buildTableHtml(t);
  assert.equal(count(frag, /<td class="col-name">/g), SSR_MAX_COLUMNS);
  assert.ok(frag.includes(`>${t.columns[SSR_MAX_COLUMNS - 1].name}<`));
  assert.ok(!frag.includes(`>${t.columns[SSR_MAX_COLUMNS].name}<`), 'column 16 is not in the raw HTML');
  assert.ok(frag.includes(`${t.columns.length} columns (first ${SSR_MAX_COLUMNS} shown)`));
  const small = { name: 'SMALL_T', type: 'TABLE', columns: [{ name: 'A' }, { name: 'B' }] };
  assert.ok(buildTableHtml(small).includes('<p class="column-count">2 columns</p>'));
});

test('column preview size is configurable and bounded', async () => {
  const { resolveMaxColumns } = await import('../lib/table-seo.mjs');
  assert.equal(resolveMaxColumns(undefined), 15);
  assert.equal(resolveMaxColumns(''), 15);
  assert.equal(resolveMaxColumns('25'), 25);
  assert.equal(resolveMaxColumns(0), 0);
  for (const bad of ['-1', '201', '1.5', 'abc', '1e3']) assert.equal(resolveMaxColumns(bad), 15, bad);
  const t = loadTable('PER_ALL_PEOPLE_F');
  const rowsFor = (v) => { const h = renderTablePage(indexHtml, t, v); return count(h.slice(h.indexOf('<div id="detail-content">')).split('</table>')[0], /<td class="col-name">/g); };
  assert.equal(rowsFor('25'), 25);
  assert.equal(rowsFor('0'), 0);
  assert.equal(rowsFor(undefined), 15);
  // Through the Pages Function: env var reaches the render.
  const { ctx } = fakeContext('/table/PER_ALL_PEOPLE_F');
  ctx.env.SSR_MAX_COLUMNS = '5';
  const body = await (await onRequestGet(ctx)).text();
  assert.equal(count(body.slice(body.indexOf('<div id="detail-content">')).split('</table>')[0], /<td class="col-name">/g), 5);
});

test('views are labelled View', () => {
  const name = readdirSync(tablesDir).map((f) => f.slice(0, -5)).find((n) => loadTable(n).type === 'VIEW');
  assert.ok(name);
  assert.match(tableTitle(loadTable(name)), / - Oracle Fusion View Columns \| HCM Tables$/);
});

test('all 14,950 shipped tables render (no table breaks the template)', () => {
  const files = readdirSync(tablesDir);
  assert.ok(files.length >= 14000, `expected the full data set, got ${files.length}`);
  let n = 0;
  for (const f of files) {
    const t = loadTable(f.slice(0, -5));
    assert.equal(t.name, f.slice(0, -5), `${f}: name field matches file name`);
    assert.ok(isValidTableName(t.name), `${f}: valid name`);
    assert.ok(tableDescription(t).length <= 300, `${f}: description length`);
    assert.ok(buildTableHtml(t).length > 0);
    n++;
  }
  // Full-template render on a spread sample keeps the run fast.
  for (let i = 0; i < files.length; i += 97) assert.notEqual(renderTablePage(indexHtml, loadTable(files[i].slice(0, -5))), null, files[i]);
  assert.equal(n, files.length);
});

test('hostile field values are escaped (no tag or attribute break-out)', () => {
  const evil = '"><script>alert(1)</script><img src=x onerror=alert(2)>';
  const t = { name: 'EVIL_T', type: 'TABLE', module: evil, category: evil, description: evil,
    columns: [{ name: evil, data_type: evil, data_length: evil, nullable: 'Y', description: evil }] };
  const html = renderTablePage(indexHtml, t);
  assert.ok(html);
  assert.equal(count(html, /<script>alert\(1\)<\/script>/g), 0);
  assert.equal(count(html, /<img src=x onerror/g), 0);
  const ld = html.match(/<script type="application\/ld\+json">(\{"@context":"https:\/\/schema.org","@type":"BreadcrumbList".*?)<\/script>/)[1];
  assert.ok(!ld.includes('<'), 'JSON-LD escapes <');
  assert.equal(renderTablePage(indexHtml, { ...t, name: 'BAD<NAME' }), null);
});

test('template drift returns null instead of a half-rewritten page', () => {
  const t = loadTable('PER_ALL_PEOPLE_F');
  assert.equal(renderTablePage(indexHtml.replace('<div id="detail-content"></div>', '<div id="detail-content" class="x"></div>'), t), null);
  assert.equal(renderTablePage(indexHtml.replace('</title>', '</title><title>x</title>'), t), null);
});

// --- Pages Function with a fake asset server ---------------------------------
function fakeContext(path, { shell = indexHtml, shellHeaders = {}, missingShell = false } = {}) {
  const calls = { next: 0 };
  const env = {
    ASSETS: {
      async fetch(u) {
        const p = new URL(u).pathname;
        if (p === '/') {
          return missingShell ? new Response('x', { status: 500 })
            : new Response(shell, { status: 200, headers: { 'content-type': 'text/html', ...shellHeaders } });
        }
        const m = p.match(/^\/data\/tables\/(.+)\.json$/);
        if (m) {
          const name = decodeURIComponent(m[1]);
          try {
            return new Response(readFileSync(join(tablesDir, `${name}.json`), 'utf8'), { headers: { 'content-type': 'application/json' } });
          } catch {
            // Cloudflare Pages SPA fallback: unknown paths get index.html with 200.
            return new Response(shell, { status: 200, headers: { 'content-type': 'text/html' } });
          }
        }
        return new Response('nf', { status: 404 });
      },
    },
  };
  const raw = path.replace(/^\/table\//, '');
  return { calls, ctx: {
    request: new Request(`https://hcm-tables.com${path}`), env, params: { name: raw },
    next: async () => { calls.next++; return new Response('STATIC', { status: 200 }); },
  } };
}

test('function: known table -> 200 with table head, _headers kept', async () => {
  const csp = "default-src 'self'";
  const { ctx } = fakeContext('/table/PER_ALL_PEOPLE_F', { shellHeaders: { 'content-security-policy': csp, 'x-content-type-options': 'nosniff' } });
  const res = await onRequestGet(ctx);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-security-policy'), csp);
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.match(res.headers.get('content-type'), /text\/html/);
  assert.ok((await res.text()).includes('<link rel="canonical" href="https://hcm-tables.com/table/PER_ALL_PEOPLE_F">'));
});

test('function: unknown table -> real 404 (was a soft 200)', async () => {
  const { ctx } = fakeContext('/table/NO_SUCH_TABLE_XYZ');
  const res = await onRequestGet(ctx);
  assert.equal(res.status, 404);
  assert.ok((await res.text()).includes('<link rel="canonical" href="https://hcm-tables.com/">'));
});

test('function: invalid / traversal names -> 404, never fetched', async () => {
  for (const p of ['/table/..%2Findex', '/table/%3Cscript%3E', '/table/a%20b', '/table/%E0%A4%A', '/table/PER%255FALL_PEOPLE_F']) {
    const { ctx } = fakeContext(p);
    assert.equal((await onRequestGet(ctx)).status, 404, p);
  }
});

test('function: template drift or shell failure -> falls through to the static page', async () => {
  const drift = fakeContext('/table/PER_ALL_PEOPLE_F', { shell: indexHtml.replace('<div id="detail-content"></div>', '') });
  assert.equal(await (await onRequestGet(drift.ctx)).text(), 'STATIC');
  assert.equal(drift.calls.next, 1);
  const broken = fakeContext('/table/PER_ALL_PEOPLE_F', { missingShell: true });
  assert.equal(await (await onRequestGet(broken.ctx)).text(), 'STATIC');
});

test('SPA client title uses the same format as the server', () => {
  assert.ok(indexHtml.includes('document.title = `${table.name} - Oracle Fusion ${typeLabel} Columns | HCM Tables`;'));
});

test('public counts match the shipped data (no inflated 35,000+ / 1.2M claims)', () => {
  const stats = JSON.parse(readFileSync(join(staticDir, 'data', 'stats.json'), 'utf8'));
  assert.equal(stats.tables + stats.views, readdirSync(tablesDir).length);
  const files = ['index.html', 'privacy.html', 'terms.html', 'hcm-cookbook.html', 'webmcp.js', 'og-image.svg']
    .map((f) => join(staticDir, f)).concat([join(root, 'API-README.md'), join(root, 'api', 'v1', 'docs.js')]);
  for (const f of files) {
    const s = readFileSync(f, 'utf8');
    assert.ok(!/35,000|35K\+|1\.2M/.test(s), `${f} still has an inflated count`);
  }
});
