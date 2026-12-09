# Oracle HCM Tables
> Last verified: 2026-07-30

## Project
- **Repo:** `github.com/mslugga35/oracle-hcm-tables` (branch: `master`)
- **Live:** https://hcm-tables.com
- **Stack:** Vanilla HTML/CSS/JS SPA, static hosting
- **Data:** 14,950 distinct tables + views (tables.json repeats names across sources: 35,763 rows), 695,591 columns, 9.5MB compact column index
- **/table/<NAME>** is server-rendered by `functions/table/[name].js` + `lib/table-seo.mjs` (title, canonical, columns; unknown = 404). Tests: `node --test tests/table-seo.test.mjs`

## 🚨 DEPLOYMENT — read before touching anything user-facing

**The live site is Cloudflare Pages. It is NOT Vercel, and it does NOT auto-deploy.**

```
hcm-tables.com  ──CNAME──▶  oracle-tables.pages.dev   (Cloudflare Pages project `oracle-tables`)
```

**Publish with:**
```bash
npx wrangler pages deploy static --project-name=oracle-tables --branch=main
```
Clear `CLOUDFLARE_API_TOKEN` first — it silently overrides `wrangler login`.

**Verify afterwards:**
```bash
node scripts/check-deploy-freshness.mjs      # exit 1 = live does not match git
```

### Why this warning exists (2026-07-30)
The site was found serving a build from **2026-05-30 — two months stale**, with
16 blog posts never public. Nothing alerted, because nothing looked broken:

- **Vercel is a decoy.** The repo is still Vercel-linked (`.vercel/`,
  `vercel.json`) and Vercel auto-deploys from git on every push and **succeeds
  every time** — to `oracle-hcm-tables.vercel.app`, which the domain does not
  point at. Vercel itself lists the domain as *"Third Party"*. Green builds,
  zero user-facing effect.
- **Cloudflare Pages deploys are `ad_hoc`** — manual uploads, not connected to
  git. Someone stopped running the command and no signal existed.

A build-status check stays green through this. The only question that catches
it is *"does production match the repo?"* — which is what
`check-deploy-freshness.mjs` asks.

### Second failure mode it catches
Cloudflare Pages serves `index.html` as an **SPA fallback** for unknown paths.
A missing blog post therefore returns **HTTP 200 with the homepage body** —
invisible to any uptime check, and read by search engines as duplicate content
rather than a clean 404. Seven posts were in this state.

### Known gap
`vercel.json` security headers (CSP, `X-Frame-Options`) **never reach
production** — they are Vercel config on a Cloudflare-served site. The live
site currently sends neither. Reinstate them at the Cloudflare layer
(Transform Rules / `_headers`), not in `vercel.json`.

## SPA Features (static/index.html)
- **Module browser:** 28 Oracle HCM module prefixes with table counts, filterable
- **Suffix badges:** _F, _TL, _VL, _M, _V, _ALL, _EO labels on table detail view
- **Related tables:** auto-detect FK relationships from column names (FK_MAP: 16 columns)
- **Join path finder:** generate SQL joins between any two tables with date-effective filters
- **JS data:** MODULE_PREFIXES (28), FK_MAP (16 FK columns), SUFFIX_INFO (7 suffixes)

## Blog Pages (41 total in static/blog/)
| # | File | Topic |
|---|------|-------|
| 1 | oracle-hcm-table-suffixes-explained.html | _F, _TL, _VL suffix guide |
| 2 | per-all-people-f-complete-guide.html | PER_ALL_PEOPLE_F deep dive |
| 3 | top-50-oracle-fusion-hcm-tables.html | Top 50 tables reference |
| 4 | otbi-subject-area-guide.html | 40+ OTBI subject areas + decision tree |
| 5 | fast-formula-examples.html | 10+ working Fast Formula examples |
| 6 | hdl-data-loader-guide.html | HDL .dat templates + troubleshooting |
| 7 | lookup-codes-reference.html | 16+ lookup types with all values |
| 8 | sql-query-library.html | 7 production SQL queries |
| 9 | oracle-absence-management-tables-configuration-guide.html | Absence management tables + SQL |
| 10 | oracle-hcm-rest-api-integration-guide.html | REST API auth, endpoints, examples |
| 11 | oracle-recruiting-cloud-tables-data-model.html | ORC tables + data model |
| 12 | oracle-workforce-compensation-tables-guide.html | Compensation tables + SQL |
| 13 | person-assignment-work-relationship-data-model-explained.html | Core data model explained |
| 14 | obiee-assertion-failure-fix.html | OBIEE/OTBI nQSError fixes |
| 15 | oracle-fusion-payroll-tables-guide.html | PAY_ schema + 8 SQL queries |
| 16 | oracle-hcm-vs-workday-2026.html | Oracle HCM vs Workday enterprise comparison |
| 17 | oracle-hcm-vs-bamboohr.html | Oracle HCM vs BambooHR mid-market comparison |
| 18 | oracle-hcm-alternatives.html | 7 best Oracle HCM alternatives |
| 19 | best-oracle-hcm-training-courses.html | Ranked training courses (Udemy, Pluralsight, Oracle U) |
| 20 | per-all-assignments-f-oracle-24b-migration-guide.html | 24B migration from _F → _M |
| 21 | oracle-hcm-ai-tools-2026.html | AI tools for Oracle HCM in 2026 |
| 22 | hdl-integration-error-debugger.html | HDL 3-table debug chain |
| 23 | oracle-hcm-compliance-audit-sql-queries.html | 8 compliance audit SQL queries |
| 24 | otbi-comma-join-explained.html | OTBI comma join root cause + fix |
| 25 | chatgpt-prompts-oracle-hcm.html | ChatGPT prompts for Oracle HCM |
| 26 | per-all-assignments-m-duplicate-rows-fix.html | PER_ALL_ASSIGNMENTS_M duplicate rows fix |
| 27 | obiee-nqserror-27042-fix.html | nQSError 27042 "At Most One Row" fix |
| 28 | obiee-subquery-joins-otbi.html | OBIEE subquery joins in OTBI |
| 29 | obiee-federation-subject-area-conflicts.html | OBIEE federation subject area conflicts |
| 30 | oracle-hcm-benefits-tables-guide.html | BEN_ schema + enrollment flows + 8 SQL queries |
| 31 | otbi-calculated-fields-guide.html | Calculated fields + 15 real-world expressions |
| 32 | oracle-hcm-vs-sap-successfactors.html | Oracle HCM vs SAP SuccessFactors enterprise comparison |
| 33 | otbi-vs-bi-publisher-when-to-use-which.html | OTBI vs BI Publisher decision guide + examples |
| 34 | oracle-hcm-headcount-query-guide.html | Beginner headcount query step-by-step |
| 35 | oracle-hcm-sox-audit-sql-queries.html | 8 SOX compliance SQL scripts |
| 36 | obiee-assertion-failure-pcriteria.html | pCriteria != 0 assertion fix |
| 37 | oracle-hcm-implementation-cost-guide.html | Implementation cost breakdown by module |
| 38 | oracle-hcm-performance-management-tables-guide.html | HRA_ performance tables + SQL |
| 39 | oracle-hcm-time-labor-tables-guide.html | HWM_ time and labor tables + SQL |
| 40 | oracle-hcm-to-rippling-migration-guide.html | Oracle HCM to Rippling migration |
| 41 | oracle-hcm-ai-assistant-setup.html | Claude/ChatGPT HCM assistant setup |
| 42 | obiee-to-oracle-analytics-cloud-migration-guide.html | OBIEE to OAC migration — what breaks + 4-week checklist |
| 43 | oracle-hcm-pre-migration-data-quality-checklist.html | 30 data quality SQL checks before migration |
| 44 | obiee-logical-sql-join-syntax-guide.html | OBIEE LEFT JOIN syntax — why it fails + correct patterns |
| 45 | why-ai-fails-obiee-sql.html | Why AI tools fail at OBIEE SQL — 5 syntax traps + fixes |

## Product Pages
- `static/oracle-hcm-consultants.html` — Consultant directory / lead gen (submit project → get quotes)
- `static/otbi-template-pack.html` — OTBI Template Pack ($97 one-time, 15 templates, mailto checkout)
- `static/compliance-sql-pack.html` — Compliance SQL Pack ($499 one-time, 12 queries: EEO-1/ACA/FLSA/SOX, email capture via subscribe.js)
- `static/obiee-sql-fixer.html` — OBIEE SQL Fixer waitlist (free tool, launches Jul 2026, email capture; Pro tier $99/mo planned)
- `static/data-quality-scanner.html` — Data Quality Scanner waitlist ($49/mo planned, 7 SQL checks, email capture via mailto)
- `static/hr-help-desk.html` — HR Help Desk waitlist ($29/mo planned, AI Q&A for Oracle HCM, email capture via mailto)

## Static Legal Pages
- `static/privacy.html` — Privacy Policy (GA4 G-NSN2JWG98H, Plausible, AdSense ca-pub-4971966903803570, Stripe, Vercel)
- `static/terms.html` — Terms of Service

## SEO & Indexing
- **GSC:** Domain property `sc-domain:hcm-tables.com`, sitemap submitted
- **IndexNow key:** `a2gd1hq32vq5pdih55ofmzswg4zmaicd` (static/*.txt)
- **Scripts:** `setup-gsc.py --check` for stats, `submit-indexnow.py` for Bing/Yandex
- **Sitemap:** 55K+ URLs (tables + blog), canonical URLs use clean paths (no .html)

## Gotchas
- vercel.json rewrite must exclude `.txt` for IndexNow key verification
- GSC uses `sc-domain:` format, not `https://` URL prefix
- Sitemap URLs must NOT have .html (canonicals are clean URLs, Vercel serves .html automatically)
- PowerShell `$_` gets eaten by bash — avoid ForEach-Object in bash-invoked PS commands
- Prefix ordering: sort by length DESC to avoid false matches
