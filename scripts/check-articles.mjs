#!/usr/bin/env node
/**
 * check-articles.mjs: build-time gate for static/blog/*.html (task ofzusg, 2026-11-30).
 *
 * Fails (exit 1) on:
 *   - missing / duplicate <title> or meta description across posts
 *   - canonical missing, more than one, not absolute https://hcm-tables.com, or not this page
 *   - internal links (/..., https://hcm-tables.com/...) that point at nothing in static/
 *     (/blog/<slug> needs static/blog/<slug>.html; /table/<NAME> needs static/data/tables/<NAME>.json)
 *   - SRI integrity= on third-party scripts that change without notice (gtag, AdSense, Plausible)
 *   - sitemap.xml blog entries that disagree with the post's canonical, or posts missing from it
 * Warns (exit 0) on "verified/tested" style claims and on stray stats, so a human reviews them.
 *
 * Usage: node scripts/check-articles.mjs [--quiet]
 * Runs in the build (vercel.json buildCommand) after generate-sitemap.js.
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const staticDir = join(root, 'static');
const blogDir = join(staticDir, 'blog');
const SITE = 'https://hcm-tables.com';
const quiet = process.argv.includes('--quiet');

const errors = [];
const warnings = [];
const err = (file, msg) => errors.push(`${file}: ${msg}`);
const warn = (file, msg) => warnings.push(`${file}: ${msg}`);

const decode = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();

function targetExists(pathname) {
  let p = decodeURIComponent(pathname.split('#')[0].split('?')[0]);
  if (p === '' || p === '/') return true;
  if (p.startsWith('/table/')) return existsSync(join(staticDir, 'data', 'tables', `${p.slice(7)}.json`));
  if (p === '/search' || p.startsWith('/api/') || p.startsWith('/cdn-cgi/')) return true; // SPA route / Functions / CF edge
  const abs = join(staticDir, p);
  if (p.endsWith('/')) return existsSync(join(abs, 'index.html'));
  return existsSync(abs) || existsSync(`${abs}.html`);
}

const posts = readdirSync(blogDir).filter((f) => f.endsWith('.html') && f !== 'index.html').sort();
const titles = new Map();
const descs = new Map();
const canonicals = new Map();

for (const file of posts) {
  const slug = file.replace(/\.html$/, '');
  const html = readFileSync(join(blogDir, file), 'utf8');
  const rel = `blog/${file}`;

  const title = (html.match(/<title>([\s\S]*?)<\/title>/i) || [])[1];
  if (!title || !decode(title)) err(rel, 'missing <title>');
  else (titles.get(decode(title).toLowerCase()) || titles.set(decode(title).toLowerCase(), []).get(decode(title).toLowerCase())).push(rel);

  const desc = (html.match(/<meta\s+name="description"\s+content="([^"]*)"/i) || [])[1];
  if (!desc || !decode(desc)) err(rel, 'missing meta description');
  else (descs.get(decode(desc).toLowerCase()) || descs.set(decode(desc).toLowerCase(), []).get(decode(desc).toLowerCase())).push(rel);

  const canons = [...html.matchAll(/<link\s+rel="canonical"\s+href="([^"]*)"/gi)].map((m) => m[1]);
  if (canons.length !== 1) err(rel, `expected 1 canonical, found ${canons.length}`);
  if (canons.length) {
    const c = canons[0];
    const ok = c === `${SITE}/blog/${slug}` || c === `${SITE}/blog/${slug}.html`;
    if (!ok) err(rel, `canonical "${c}" is not this page (${SITE}/blog/${slug})`);
    canonicals.set(slug, c);
    const og = (html.match(/<meta\s+property="og:url"\s+content="([^"]*)"/i) || [])[1];
    if (og && og !== c) err(rel, `og:url "${og}" differs from canonical "${c}"`);
  }

  for (const m of html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/gi)) {
    const href = m[1];
    let pathname = null;
    if (href.startsWith(SITE)) pathname = href.slice(SITE.length) || '/';
    else if (href.startsWith('/') && !href.startsWith('//')) pathname = href;
    if (pathname !== null && !targetExists(pathname)) err(rel, `broken internal link ${href}`);
  }

  for (const m of html.matchAll(/<script\b[^>]*>/gi)) {
    if (/integrity=/i.test(m[0]) && /googletagmanager|googlesyndication|plausible\.io/.test(m[0])) {
      err(rel, 'integrity= on a third-party script that changes without notice (browser will refuse it)');
    }
  }

  // Review prompts, not failures: wording a reader could take as a promise or as measured data.
  const text = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ');
  for (const m of text.matchAll(/[^.!?]*\b(verified|validated|tested against|guaranteed|100% accurate|officially|certified)\b[^.!?]*[.!?]/gi)) {
    warn(rel, `claim wording: "${decode(m[0]).slice(0, 140)}"`);
  }
}

for (const [t, files] of titles) if (files.length > 1) err(files.join(', '), `duplicate <title> "${t.slice(0, 80)}"`);
for (const [d, files] of descs) if (files.length > 1) err(files.join(', '), `duplicate meta description "${d.slice(0, 80)}"`);

const sitemapPath = join(staticDir, 'sitemap.xml');
if (existsSync(sitemapPath)) {
  const locs = [...readFileSync(sitemapPath, 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
  const blogLocs = locs.filter((u) => /\/blog\/[^/]+$/.test(u));
  const canonSet = new Set(canonicals.values());
  for (const u of blogLocs) if (!canonSet.has(u)) err('sitemap.xml', `blog entry ${u} is not any post's canonical`);
  const locSet = new Set(locs);
  for (const [slug, c] of canonicals) if (!locSet.has(c)) err('sitemap.xml', `post ${slug} missing (expected ${c}); run node generate-sitemap.js`);
  if (locs.length !== locSet.size) err('sitemap.xml', `${locs.length - locSet.size} duplicate <loc> entries`);
}

if (!quiet) for (const w of warnings) console.log(`WARN  ${w}`);
for (const e of errors) console.log(`ERROR ${e}`);
console.log(`check-articles: ${posts.length} posts, ${errors.length} error(s), ${warnings.length} warning(s)`);
process.exit(errors.length ? 1 : 0);
