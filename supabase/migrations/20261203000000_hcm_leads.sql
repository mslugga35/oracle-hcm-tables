-- hcm_leads: email leads from hcm-tables.com (Cloudflare Pages Function /api/subscribe).
-- Target: Supabase project B (ebhtzgimevacvcgiyesc). NOT applied to production by this commit.
-- Follows hiop/security/DB-LEAST-PRIVILEGE-STANDARD.md ("better still" path): anon has NO table grant; the only public
-- write path is the SECURITY DEFINER function submit_hcm_lead (validation + dedupe + volume caps in the database).
-- Rollback: supabase/rollbacks/20261203000000_hcm_leads_ROLLBACK.sql

begin;

create table public.hcm_leads (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  email      text not null,
  source     text not null default 'unknown',
  type       text not null default 'lead',
  constraint hcm_leads_email_len_chk  check (char_length(email) between 3 and 254),
  constraint hcm_leads_email_fmt_chk  check (email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' and email !~ '[[:cntrl:]]'),
  constraint hcm_leads_source_chk     check (source ~ '^[a-z0-9][a-z0-9_-]{0,63}$'),
  constraint hcm_leads_type_chk       check (type in ('lead', 'purchase'))
);

comment on table public.hcm_leads is 'hcm-tables.com email leads. Written only through public.submit_hcm_lead via /api/subscribe; read by service_role only (Hetzner notifier).';

alter table public.hcm_leads enable row level security;

-- Supabase grants new tables to anon/authenticated by default: close that. anon gets NO table access at all;
-- the only door is the RPC below, which enforces validation, dedupe and volume caps inside the database.
revoke all on public.hcm_leads from anon, authenticated;
grant all on public.hcm_leads to service_role;

create policy hcm_leads_service_all on public.hcm_leads
  for all to service_role using (true) with check (true);

-- Cheap checks for the dedupe and cap queries.
create index hcm_leads_created_at_idx on public.hcm_leads (created_at desc);
create index hcm_leads_email_created_idx on public.hcm_leads (lower(email), created_at desc);

-- submit_hcm_lead: the public write path. Returns 'ok' | 'invalid' | 'rate_limited' (the Function maps them to 200/400/429).
--   'ok' is returned for a new row, a honeypot hit AND a duplicate alike, so the public cannot probe which emails exist.
--   honeypot (p_hp not empty) -> nothing stored
--   same email (case-insensitive) within 24 h -> nothing stored
--   more than 30 rows in the last hour or 200 in the last 24 h (global) -> 'rate_limited'
-- Runs as the table owner (bypasses RLS) with an empty search_path; every name is schema-qualified.
create function public.submit_hcm_lead(
  p_email  text,
  p_source text default 'unknown',
  p_type   text default 'lead',
  p_hp     text default ''
) returns text
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  v_email  text := pg_catalog.btrim(coalesce(p_email, ''));
  v_source text := pg_catalog.lower(pg_catalog.btrim(coalesce(p_source, '')));
  v_type   text := coalesce(p_type, 'lead');
begin
  if coalesce(p_hp, '') <> '' then
    return 'ok';
  end if;

  if pg_catalog.char_length(v_email) not between 3 and 254
     or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
     or v_email ~ '[[:cntrl:]]' then
    return 'invalid';
  end if;

  if v_source !~ '^[a-z0-9][a-z0-9_-]{0,63}$' then v_source := 'unknown'; end if;
  if v_type not in ('lead', 'purchase') then v_type := 'lead'; end if;

  -- One writer at a time, so concurrent submits cannot slip past the caps.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('public.hcm_leads'));

  -- Caps first: during a cap every caller (new or duplicate) gets 'rate_limited', so a cap cannot reveal which emails exist.
  if (select pg_catalog.count(*) from public.hcm_leads l where l.created_at > pg_catalog.now() - interval '1 hour') >= 30
     or (select pg_catalog.count(*) from public.hcm_leads l where l.created_at > pg_catalog.now() - interval '24 hours') >= 200 then
    return 'rate_limited';
  end if;

  if exists (select 1 from public.hcm_leads l
              where pg_catalog.lower(l.email) = pg_catalog.lower(v_email)
                and l.created_at > pg_catalog.now() - interval '24 hours') then
    return 'ok';
  end if;

  insert into public.hcm_leads (email, source, type) values (v_email, v_source, v_type);
  return 'ok';
end
$fn$;

revoke all on function public.submit_hcm_lead(text, text, text, text) from public;
revoke all on function public.submit_hcm_lead(text, text, text, text) from authenticated, service_role;
grant execute on function public.submit_hcm_lead(text, text, text, text) to anon;

commit;
