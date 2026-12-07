# ofzusg: Content-Security-Policy fix for hcm-tables.com

Date: 2026-11-30 · Branch: `site/ofzusg-csp` · Risk tier: Medium (headers and asset paths on a
static site; no auth, payment or data change; revert is one deploy).

## Where the headers come from

- `hcm-tables.com` is served by **Cloudflare Pages** (project `oracle-tables`). Live responses carry
  `server: cloudflare` and `cf-ray`, no `x-vercel-id`.
- The live CSP is **`static/_headers`**, byte for byte. No `<meta http-equiv>` CSP exists on any page.
  `vercel.json` headers apply only to Vercel deployments, which do not serve the domain.
- Cloudflare injects two scripts at the edge that are not in the repo:
  `static.cloudflareinsights.com/beacon.min.js` (Web Analytics) and
  `/cdn-cgi/scripts/.../email-decode.min.js` (email obfuscation, same origin).

## Root cause (measured on live, 2026-11-30, Playwright + Edge)

45 CSP violations across 8 pages (home, table, two blog posts, blog index, search, search query,
compliance pack) at desktop 1366 and phone 390:

| Blocked | Directive | Effect |
|---|---|---|
| `static.cloudflareinsights.com/beacon.min.js` | script-src | Cloudflare Web Analytics dead on every page |
| `googleads.g.doubleclick.net` (x2 per page) | frame-src | AdSense ad frames refused |
| `ep1.adtrafficquality.google/getconfig/sodar` | connect-src | AdSense ad-quality check refused |

Policy defects besides the violations:

- `js.stripe.com` allowed in script-src and frame-src; nothing on the site loads Stripe.js
  (purchases are `buy.stripe.com` links).
- All of `https://unpkg.com` allowed for one file (`lucide@0.344.0`).
- No `object-src`, `base-uri`, `frame-ancestors` or `form-action`, which are the directives that
  limit damage while `'unsafe-inline'` stays.
- GA4 collect allowed only on `www.google-analytics.com`; GA4 also uses `region1.google-analytics.com`
  and `*.analytics.google.com`.
- `vercel.json` carried an older, different policy.

Found during the same probe (not CSP, but "broken assets"): every `/table/<NAME>` deep link
(about 15,000 sitemap URLs) showed **"Table Not Found"**. `index.html` fetched `data/...` and loaded
`webmcp.js` with relative paths. Under `/table/X` they resolved to `/table/data/...` and
`/table/webmcp.js`; the Pages SPA fallback returned `index.html` for both, so the JSON parse failed and
`webmcp.js` was refused under `nosniff` (MIME `text/html`).

## Solution

New policy (`static/_headers`, mirrored in `vercel.json`):

```
default-src 'self';
script-src 'self' 'unsafe-inline' https://unpkg.com/lucide@0.344.0/ https://pagead2.googlesyndication.com
  https://tpc.googlesyndication.com https://*.adtrafficquality.google https://www.googletagmanager.com
  https://plausible.io https://outgoing-oyster-428.convex.site https://static.cloudflareinsights.com;
style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;
font-src 'self' https://fonts.gstatic.com;
img-src 'self' data: https:;
connect-src 'self' https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com
  https://pagead2.googlesyndication.com https://*.adtrafficquality.google https://stats.g.doubleclick.net https://plausible.io
  https://outgoing-oyster-428.convex.site https://cloudflareinsights.com;
frame-src https://*.g.doubleclick.net https://pagead2.googlesyndication.com https://tpc.googlesyndication.com https://www.google.com
  https://*.adtrafficquality.google;
object-src 'none'; base-uri 'self'; form-action 'self' mailto:; frame-ancestors 'self';
upgrade-insecure-requests
```

`form-action` includes `mailto:` because two waitlist forms post to `mailto:`. Asset paths in
`static/index.html` and `static/webmcp.js` are now root-absolute (`/data/...`, `/webmcp.js`).
No copy, pricing or positioning changed.

## Files changed

- `static/_headers`: new policy and a comment listing why each origin is there.
- `vercel.json`: same CSP; X-Frame-Options `SAMEORIGIN` and Referrer-Policy aligned with `_headers`.
- `static/index.html`, `static/webmcp.js`: five relative paths made root-absolute.
- `tests/csp-headers.test.mjs` (new): 10 `node:test` cases.
- `static/blog/obiee-federation-subject-area-conflicts.html`, `static/blog/obiee-subquery-joins-otbi.html`:
  removed invented `integrity="sha384-..."` attributes from the gtag, AdSense and Plausible tags. Those
  hashes never matched, so the browser refused all three scripts on both pages (found by the reviewer).

## Tests and results

| Check | Result |
|---|---|
| `node --test tests/csp-headers.test.mjs` | 10 pass, 0 fail |
| Same tests against the old files (stash) | 3 pass, **5 fail**; SRI test fails on the old blog files (9 pass, 1 fail) |
| Build (`vercel.json` buildCommand: `sync-harbor-blog-index.mjs`, `generate-blog-schema.mjs`) | exit 0, no tracked file changed |
| `node --check` on `webmcp.js`, `subscribe.js`; `vercel.json` parses | ok |
| Lint / typecheck | none configured in this repo (no package.json, no CI workflow besides `@claude`) |
| Playwright BEFORE, live | **45 violations**; `/table/PER_ALL_PEOPLE_F` = "Table Not Found" |
| Playwright, new CSP injected into live responses (real Cloudflare edge + live AdSense) | **0 violations** on all 13 page loads + search (incl. the SRI page) |
| Playwright AFTER, local Pages emulator serving `static/` with the new `_headers` | **0 violations**; table page renders 106 rows; search returns results; GA4, Plausible, AdSense, Harbor, Inter + JetBrains Mono load; horizontal overflow 0 at 390 |

Screenshots (scratchpad, not committed): `before-{home,table}-{desktop,phone}.png` and
`after-{home,table}-{desktop,phone}.png` under `scratchpad/websites/ofzusg-shots/`.

## Commits

- `76c93077` fix(site): root-absolute asset paths so /table/<NAME> deep links load
- `5df3e4b0` fix(security): CSP that matches what the site loads, plus regression tests
- `docs:` engineering note commit, plus a follow-up commit applying review findings

## Deploy (needs Matt's approval; not done)

Merge to `master`, then from the repo root:

```
unset CF_API_TOKEN CLOUDFLARE_API_TOKEN
npx wrangler pages deploy static --project-name=oracle-tables --branch=main --commit-dirty=true
node scripts/check-deploy-freshness.mjs
```

Without `--branch=main` the upload lands as a Preview and the domain keeps the old headers.

## Rollback

Revert the two commits on `master` and redeploy with the same command, or in the Cloudflare
dashboard (Pages > oracle-tables > Deployments) promote the previous production deployment.
Nothing outside the repo was changed.

## Limitations

- `'unsafe-inline'` stays in `script-src`: 83 inline `<script>` blocks and about 196 inline `on*=`
  handlers across 30 pages, and Harbor adds articles daily. Removing it needs a build step that
  hashes inline scripts and moves handlers to `addEventListener`, or a Pages `_middleware.js`
  adding per-request nonces with `'strict-dynamic'` (Google's recommended AdSense setup). Both are
  bigger than this fix.
- `img-src https:` stays broad because AdSense creatives come from many hosts.
- AdSense can call country-specific `adservice.google.*` hosts for some visitors; none appeared in
  testing from the US. If ad revenue drops after deploy, check the browser console for
  `frame-src` / `connect-src` refusals and add the reported host.
- The AFTER run used a local emulator of Pages (headers, clean URLs, SPA fallback), not wrangler,
  which is not installed on PC2. The real edge was covered by injecting the new policy into live
  responses.
- PRE-EXISTING, not fixed: forms call `/api/subscribe`, but `functions/api/` has only
  `search-gate.js` and `unlock.js`. `api/subscribe.js` is a Vercel function, so on Cloudflare Pages
  that endpoint does not exist and the email-capture forms likely fail (not tested here).
- `X-XSS-Protection: 1; mode=block` left as is (modern guidance is `0`; browsers ignore it).
- Fresh review (Adversarial Evaluator, Sonnet): no blocking issue. Acted on: wildcard
  `*.adtrafficquality.google` in script-src, `*.g.doubleclick.net` + pagead2 in frame-src,
  `stats.g.doubleclick.net` in connect-src, the SRI defect, directive-name and line-length tests.
  Not acted on: `fundingchoicesmessages.google.com` (no consent message seen on the site; add it if
  one is turned on in AdSense). `/api/*` Function responses do not get `_headers` (PRE-EXISTING;
  they return JSON, not HTML).

## Deployment status (2026-11-30)

**Not deployed.** The deploy protocol starts by recording the live Cloudflare Pages deployment id,
and a deploy needs the Pages API token. Reading the token file was denied by the permission system,
so neither the BEFORE deployment id nor the deploy itself could be done from this session. Nothing was
pushed to master.

### Production baseline (live, before any deploy; Playwright + Edge)

| Check | Live result |
|---|---|
| robots.txt | 200, one sitemap |
| sitemap.xml | 13,720 URLs (13,648 tables, 72 other), all `https://hcm-tables.com/`, 0 duplicates |
| 22 table pages spread across the sitemap (first `ACO_CN_ACCRUED_BALANCES_VX`, last `ZX_WITHHOLDING_LINES`) | **22/22 "Table Not Found"**; canonical = homepage on all 22 |
| 50 sitemap URLs (25 table, 25 other) | 50/50 HTTP 200; **25/25 table URLs "Table Not Found"**; non-table canonicals self |
| Fake URLs (`/this-page-does-not-exist-xyz`, `/blog/no-such-post-xyz`, `/table/NO_SUCH_TABLE_XYZ`, `/data/tables/NO_SUCH.json`) | **all 200 with the homepage body (soft 404)** |
| Security headers | CSP, X-Frame-Options SAMEORIGIN, nosniff, strict-origin-when-cross-origin present |
| CSP violations | 4 per page (1 on `obiee-subquery-joins-otbi`, where SRI already blocks the ad/analytics scripts) |
| AdSense / GA4 / Plausible | load on home, table, blog, search; **blocked on `obiee-subquery-joins-otbi`** (bad SRI) |
| Search | `/?q=PER_ALL_PEOPLE` returns results |
| 390px | no sideways scroll |

The same smoke against the branch (local Pages emulation): 22/22 table pages render with the right
canonical (7 of them show only the header row because their data file has an empty column list),
0 CSP violations, analytics and ads load on every page tested, soft-404 behaviour unchanged.

### Sitemap must be regenerated at deploy time

The committed `static/sitemap.xml` dates from 2026-03 (19 non-table URLs). The live one (72) was
generated outside git. It cannot be committed: it is 2.4 MB and a local commit hook blocks files over
500 KB. `node generate-sitemap.js` reproduces the live file exactly (13,720 URLs), so the build now
runs it (see below). Deploying `static/` without running it would drop 53 blog URLs from the sitemap.

### Deploy procedure (for whoever holds the Pages token)

```
# BEFORE: record the live deployment id (rollback target)
npx wrangler pages deployment list --project-name=oracle-tables
# build exactly as vercel.json buildCommand does (includes sitemap + check-articles gate)
node scripts/sync-harbor-blog-index.mjs && node scripts/generate-blog-schema.mjs && node generate-sitemap.js && node scripts/check-articles.mjs --quiet
node --test tests/csp-headers.test.mjs tests/check-articles.test.mjs
npx wrangler pages deploy static --project-name=oracle-tables --branch=main --commit-dirty=true
```

Rollback: Cloudflare dashboard > Pages > oracle-tables > Deployments > the recorded previous
production deployment > "Rollback to this deployment" (or redeploy that commit's `static/` with the
same command). Verify with the smoke script afterwards.

Open items found by the smoke (not fixed here):
- Soft 404s: every unknown URL returns 200 with the homepage. Fix: add `static/404.html` (Pages then
  returns a real 404 for unknown paths), and have the SPA return a real 404 for unknown `/table/`
  names (needs a Pages Function or prerendered table pages, since the SPA shell is static).
- Table pages ship `canonical = https://hcm-tables.com/` in the HTML and only correct it in JS.
- 3,254 of the 14,950 table JSON files have an empty column list (measured 2026-11-30); their pages
  render only a header row, and those whose names have no trailing `_` are in the sitemap (thin pages).

## Part 2: Harbor article audit

Scope: the 18 articles Harbor published (commits titled "Publish:"). Full claim-by-claim before/after
table: `docs/engineering-notes/ofzusg-article-audit.md`.

Method: three read-only Oracle HCM reviewers (Sonnet) read six articles each; every finding was then
checked against `static/data/tables/*.json` or the site's own `stats.json` before editing. Applied with
a scripted, all-or-nothing edit list. Rejected findings: "1.2 million columns" (matches `stats.json`),
"14,950 tables" (= 14,789 tables + 161 views on the homepage), "IRS exposure" for ACA status (accurate),
"off by 200%" (a worked example, not a statistic), `PER_ALL_ASSIGNMENTS_F` to `_M` rewrites (`_F` is a
valid view), product prices and pack descriptions (pricing/positioning, left for Matt).

Result: 136 content edits and 97 internal-link repairs. Categories: fabricated or unsourced
statistics (dating-app, candidate-experience, "95%", "3.5x slower", "79%", "#1 cause", templated
"19 min read"), E-Business Suite security concepts presented as Fusion, columns that do not exist on
the tables named (GENDER/DATE_OF_BIRTH/NATIONAL_IDENTIFIER/FULL_NAME on PER_ALL_PEOPLE_F,
PERSON_NUMBER on PER_PERSONS, STATUS/REASON_ID on ANC_PER_ABS_ENTRIES), wrong table names
(ANC_ABS_*_F, PAY_RUN_RESULTS_F), Fast Formula described as a BI Publisher feature, an unverifiable
26A profile option presented as a schema switch, and "in 2027" in a title with nothing 2027-specific.

Articles that still need a human decision (rewrite or unpublish), because the errors were structural:
- `release-26a-redwood-absence-management-schema-shifts-explained-for-hcm-developer`: most specific
  26A claims were unsourced and are removed; what remains is thin.
- `per-all-people-f-vs-per-all-assignments-f-which-drives-assignment-security`: built on EBS
  "secure view / responsibility" security; the false sentences are removed, the framing remains.
- `how-to-query-worker-data-using-perallpeoplef-table-...`: three of its sample queries relied on
  columns the table does not have and are removed.

### scripts/check-articles.mjs (build gate)

Fails the build on: missing or duplicate title/meta description, canonical missing/duplicated/not
absolute/not self, `og:url` differing from canonical, internal links to nothing in `static/`
(`/table/X` needs `data/tables/X.json`), SRI on gtag/AdSense/Plausible, sitemap blog entries that
disagree with a post's canonical, posts missing from the sitemap, duplicate sitemap entries. Warns on
"verified/validated/guaranteed/certified" wording for human review. Wired into `vercel.json`
`buildCommand` after `generate-sitemap.js`; `tests/check-articles.test.mjs` runs it under `node --test`.
On the pre-audit content it reported 97 errors (all broken internal links); now 0.

Hand-written (non-Harbor) posts still carry some of the same patterns ("95%" and "#1 cause" in
`per-all-assignments-m-duplicate-rows-fix`, `otbi-comma-join-explained`, `obiee-subquery-joins-otbi`)
and link text naming tables that do not exist (e.g. `CMP_SALARY_F`, `PER_PERSON_LEGISLATIVE_F`;
links removed, text kept). Out of this audit's scope; listed for a follow-up.
