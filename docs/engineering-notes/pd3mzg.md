# pd3mzg: server-rendered /table/<NAME> pages + honest counts (website program 3.4)

Branch `site/pd3mzg-table-seo` (from master 68cf1e3d). Risk tier: **Medium** (SEO pages, no data, payments or auth).

## Problem
1. **Every table page looked like the homepage before JavaScript.** `/table/<NAME>` (13,648 URLs in the sitemap)
   was answered by the SPA fallback `index.html`: homepage title, homepage description and
   `<link rel="canonical" href="https://hcm-tables.com/">`. JS fixed the tags later. Crawlers that don't run JS
   (Bing in part, AI crawlers, link previews) saw 13.6k copies of the homepage. Google saw a raw-HTML canonical
   pointing every table page at `/`, which contradicts the rendered page.
2. **Unknown table names were a soft 200** (the SPA shows "Table Not Found" with HTTP 200).
3. **Inflated counts.** "35,000+ tables" and "1.2M+ columns" (title, meta, hero badge, FAQ, footer links, API
   docs, README) and the live counters (stats.json: 35,602 / 1,201,963). `tables_views` holds the same object once
   per source (up to 5 rows per name: 35,763 rows, **14,950 distinct**). Columns over distinct objects:
   **695,591**.

## Why not static pages
Cloudflare Pages (free) allows 20,000 files per deployment. The site already ships 15,049 (14,950 per-table JSON
files). 13.6k pre-rendered HTML pages would put it at ~28.7k. A Pages Function adds zero files.

## Solution
- `functions/table/[name].js` (Pages Function, auto-routed to `/table/*` only):
  - fetches the shell (`/`) and `/data/tables/<NAME>.json` through `env.ASSETS`;
  - valid name + JSON present: returns the shell rewritten by `lib/table-seo.mjs` with status 200;
  - unknown/invalid name: returns the shell with **404**;
  - anything unexpected (asset error, template changed): `context.next()`, which is today's behaviour.
  - Response headers are copied from the shell response, so `static/_headers` (CSP etc.) still applies.
    Verified in `wrangler pages dev`.
- `lib/table-seo.mjs` (pure string functions, testable in Node):
  - rewrites the title, `meta name=title`/description, canonical, og:url/title/description and
    twitter:url/title/description;
  - adds BreadcrumbList JSON-LD;
  - marks `#table-detail` active and pre-fills `#detail-content` with the **first 15 columns** (SSR_MAX_COLUMNS) and "N columns (first 15 shown)", using the SPA's own classes. The full list stays behind the SPA paywallGate (5 free table views/day). Serving all columns in raw HTML would let anyone bypass the gate with JS off; raising the cap is an owner pricing decision.
  - Each of the 13 anchors must match exactly once, or it returns null (fall back). All values are HTML-escaped;
    JSON-LD escapes `<`.
- SPA `showTable` uses the same title/description strings, so nothing flips when JS takes over.
- Counts: stats.json is recomputed from the shipped per-table files (14,789 tables + 161 views, 695,591 columns).
  `export.js` stats SQL now counts DISTINCT names and the columns of one row per name. Text claims become 14,900+ /
  695,000+ in index.html, privacy, terms, hcm-cookbook, webmcp.js, api/v1/docs.js and README.

## Changed claims (before → after)
| Where | Before | After |
|---|---|---|
| og-image.png / og-image.svg (share image), API-README | 35,000+ / 35K+ / 1.2M+ | 14,900+ / 14.9K+ / 695K+ |
| index.html title, meta, og, twitter, hero badge, JSON-LD features, unlock banner | 35,000+ tables / 1.2M+ columns (banner: 14,950+ … 1.2M) | 14,900+ / 695,000+ |
| index.html FAQ "What Oracle HCM tables are available?" | "Oracle HCM Cloud includes 35,000+ tables covering Core HR…" | "This index covers 14,900+ Oracle Fusion Cloud tables and views: HCM (…) plus Financials, SCM and CX." |
| Live counters (stats.json) | 35,602 tables · 1,201,963 columns | 14,789 tables · 695,591 columns (views 161 unchanged) |
| privacy, terms, hcm-cookbook footer link | Search 35,000+ Oracle … | Search 14,900+ Oracle … |
| webmcp.js tool description | … 1.2M columns | … 695,000+ columns |
| api/v1/docs.js, README | 35,000+ / 1.2M+ | 14,900+ / 695,000+ |

Not changed (follow-up): ~30 blog articles mention "35,000+" or "1.2M". They are Harbor-generated content and go
through the article check / Harbor settings (task dctmot) rather than a hand edit.

## Independent review (Adversarial Evaluator, Sonnet): APPROVE WITH NITS
| # | Finding | Resolution |
|---|---|---|
| 1 MAJOR | Full SSR column list bypasses the paywall | Raw HTML capped at 15 columns; owner decides whether to raise it |
| 2 MINOR | og-image.png/.svg + API-README still said 35,000+/1.2M+ | Fixed; PNG re-rendered from the SVG (Edge, 1200x630); test covers them |
| 4 MINOR | Possible double-decoding of the route param | Name now read from the raw path, decoded once; /table/PER%255F… = 404 (test + wrangler) |
| 6 MINOR | content-encoding could be copied | content-encoding + transfer-encoding dropped |
| 3 / 5 / 7 | Blog counts; /table/ with trailing slash still soft 200 (pre-existing); $/# names (none shipped) | Not changed: follow-ups |

## Tests (actual results, PC2, Node 24)
- `node --test tests/table-seo.test.mjs`: **14/14 pass** (after review fixes). Covers:
  - name validation; anchors in the live template;
  - PER_ALL_PEOPLE_F head, canonical, rows and JSON-LD;
  - View labelling; all 14,950 table files valid (template render on a 1-in-97 sample);
  - XSS escaping; template drift falls back to null;
  - the function with a fake ASSETS: 200 + `_headers` kept / unknown 404 / invalid 404 / drift and shell failure
    fall through;
  - SPA title parity; counts match the data.
- Mutation checks: disabling escaping fails a test; dropping the SPA-fallback (not-JSON) check fails a test.
- `tests/csp-headers.test.mjs`: 11/11 pass.
- `tests/check-articles.test.mjs`: fails **PRE-EXISTING** on master too. The committed sitemap is stale; the deploy
  procedure runs `node generate-sitemap.js`.
- `wrangler pages dev static` (wrangler 4):

  | Route | Result |
  |---|---|
  | /table/PER_ALL_PEOPLE_F | 200, own title and canonical, CSP + nosniff present, 57 ms |
  | /table/ACO_CN_ACCRUED_BALANCES_VX_ | 200, 651 rows |
  | /table/NO_SUCH_TABLE_XYZ | 404 |
  | /table/a%20b | 404 |
  | blog, /data, /api | unchanged |
- Playwright (Edge) on the local dev server:
  - 1366 and 390: 0 console errors, no sideways scroll, 105 rows with JS on and JS off;
  - home counters 14,789 / 161 / 695,591; badge "14,900+ Tables indexed".

## Deploy (PC1: wrangler login)
The standard procedure in CLAUDE.md, run from the **repo root** so `functions/` is bundled:
1. `node generate-sitemap.js`
2. clear CLOUDFLARE_API_TOKEN
3. `npx wrangler pages deploy static --project-name=oracle-tables --branch=main`
4. `node scripts/check-deploy-freshness.mjs`

Live checks after deploy:
- view-source of /table/PER_ALL_PEOPLE_F shows its own canonical;
- /table/NO_SUCH_X returns 404;
- CSP header present on /table/*;
- 20 random sitemap table URLs return 200 with their own title.

## Rollback
Cloudflare dashboard → Pages → oracle-tables → Deployments → roll back to the previous deployment (record its id
first), or revert the merge commit and redeploy. No data or DB changes.

## Limitations / risks
- Workers free plan: 100k Function requests/day are shared with /api/*. Table-page traffic must stay under that.
  Muse/PC1: check Cloudflare analytics before deploy. If the limit is hit, function routes error until the daily
  reset. Mitigation if needed: a `_routes.json` exclude, or revert.
- CPU: largest table (651 columns) rewrites in well under the 10 ms CPU budget locally; not measured on the edge.
- Hero `<h1>` stays "Oracle Cloud Tables" on table pages; the table name is in `<title>` and the detail `<h2>`.
- Column-level pages (/column/<NAME>) are not built. columns.json is 7.6 MB, too heavy per request; it would need a
  pre-split index (follow-up if the table pages show traction in Search Console).
- The homepage FAQPage JSON-LD is also served on every table page (pre-existing behaviour of the SPA shell).

## Owner decision 2026-12-08 + configurable preview
- Matt approved the 15-column preview (owner task de41ow, option A).
- The size is configurable without code changes: Cloudflare Pages env var `SSR_MAX_COLUMNS` (integer 0-200;
  unset or invalid = 15). Change it in dashboard > oracle-tables > Settings > Variables; it applies on the next
  deployment. Tested in tests/table-seo.test.mjs ("configurable and bounded").
- Deploy is gated on Muse verifying the paywall (owner 12-08). Pre-existing finding from PC2:
  - the full column data has always been a public static file (/data/tables/<NAME>.json, plus tables.json and
    columns.json), which the SPA itself downloads;
  - /api/search-gate only counts views (in-memory per isolate) and never withholds data;
  - paywallGate fails open on network error.
  So the daily limit is browser-enforced today, independent of this change.
