-- Restore the former projection; keep all saved source records and privacy flags.
begin;
create or replace function public.profile_activity_public(a jsonb)
returns jsonb language sql immutable set search_path='' as $$
 select case when a ? 'presentation' then a || jsonb_build_object(
 'title',case when (a->'presentation'->>'title')::boolean then a->>'title' else '' end,
 'organizer',case when (a->'presentation'->>'organizer')::boolean then coalesce(a->>'organizer','') else '' end,
 'period',case when (a->'presentation'->>'period')::boolean then a->>'period' else '' end,
 'description',case when a->'presentation'->>'description'='hidden' then '' else a->>'description' end,
 'learning','') else a end;
$$;
revoke all on function public.profile_activity_public(jsonb) from public,anon,authenticated;
create or replace function public.profile_activity_has_content(a jsonb)
returns boolean language sql immutable set search_path='' as $$
 select not(a ? 'presentation') or exists(
 select 1 from jsonb_each(public.profile_activity_public(a)-array['id','category','presentation','learning']::text[]) e
 where jsonb_typeof(e.value)='string' and btrim(e.value#>>'{}')<>'');
$$;
revoke all on function public.profile_activity_has_content(jsonb) from public,anon,authenticated;
drop function public.profile_activity_career_status(jsonb,date);
drop function public.profile_career_date_boundary(text,boolean);
commit;
