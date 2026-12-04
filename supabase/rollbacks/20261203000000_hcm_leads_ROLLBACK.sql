-- Rollback for 20261203000000_hcm_leads.sql. Removes ONLY public.hcm_leads and its function (no other object is touched).
-- WARNING: drops every stored lead. Export first if any real leads exist:
--   select * from public.hcm_leads order by id;
begin;
drop function if exists public.submit_hcm_lead(text, text, text, text);
drop policy if exists hcm_leads_service_all on public.hcm_leads;
drop table if exists public.hcm_leads;
commit;
