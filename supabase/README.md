# hcm_leads (HCM Tables lead capture)

Flow: visitor form -> `static/subscribe.js` -> Cloudflare Pages Function `functions/api/subscribe.js` -> Supabase table
`public.hcm_leads` via the SECURITY DEFINER RPC `submit_hcm_lead` (anon has no table access; dedupe 24 h, caps 30/h and 200/day) -> Hetzner poller `lead-notify.mjs hcm-leads` -> ops Telegram alert.

- `migrations/20261203000000_hcm_leads.sql`: table, RLS, grants, policies. NOT applied to production by this repo.
- `rollbacks/20261203000000_hcm_leads_ROLLBACK.sql`: drops only `hcm_leads`.
- CF Pages env var NAMES: `SUPABASE_URL`, `SUPABASE_ANON_KEY` (required; the anon key can only EXECUTE the RPC), `LEADS_WEBHOOK_URL` (optional Discord copy).
- Tests: `node --test tests/subscribe.test.mjs` (unit). `tests/e2e-local-leads.mjs` is a loopback-only end-to-end
  proof against a throwaway local Postgres + PostgREST (refuses any non-loopback URL); `tests/local-gateway.mjs`
  maps `/rest/v1/*` to a bare PostgREST the way the Supabase gateway does.
