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
