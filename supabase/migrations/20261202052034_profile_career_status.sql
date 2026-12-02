-- Project current/previous without exposing hidden dates; retain source records.
begin;
create or replace function public.profile_career_date_boundary(value text, is_end boolean)
returns date language plpgsql immutable set search_path='' as $$
declare v text; m text[]; y int; mon int; d int;
begin
 v:=btrim(regexp_replace(btrim(value),'\s*(년|월|일|[./])\s*','-','g'),'- ');
 if v ~ '^[0-9]{6}([0-9]{2})?$' then
  v:=substr(v,1,4)||'-'||substr(v,5,2)||case when length(v)=8 then '-'||substr(v,7,2) else '' end;
 end if;
 m:=regexp_match(v,'^([0-9]{4}|[0-9]{2})(?:-([0-9]{1,2})(?:-([0-9]{1,2}))?)?$');
 if m is null then return null; end if;
 y:=m[1]::int; if length(m[1])=2 then y:=y+2000; end if;
 if y<1000 or y>9999 then return null; end if;
 mon:=coalesce(m[2]::int,case when is_end then 12 else 1 end);
 if mon<1 or mon>12 then return null; end if;
 d:=coalesce(m[3]::int,case when is_end then extract(day from (make_date(y,mon,1)+interval '1 month - 1 day'))::int else 1 end);
 return make_date(y,mon,d);
exception when datetime_field_overflow then return null;
end; $$;
revoke all on function public.profile_career_date_boundary(text,boolean) from public,anon,authenticated;

create or replace function public.profile_activity_career_status(a jsonb, today date)
returns text language plpgsql immutable set search_path='' as $$
declare parts text[]; first_day date; last_day date;
begin
 if a->>'category' is distinct from '경력' then return null; end if;
 parts:=regexp_split_to_array(btrim(a->>'period'),'\s*[~～–—]\s*|\s+-\s+|(?<=^[0-9]{4})-(?=[0-9]{4}$)');
 if array_length(parts,1) is distinct from 2 then return null; end if;
 first_day:=public.profile_career_date_boundary(parts[1],false);
 if first_day is null or first_day>today then return null; end if;
 if parts[2] in ('현재','진행 중','진행중') then return 'current'; end if;
 last_day:=public.profile_career_date_boundary(parts[2],true);
 if last_day is null or last_day<first_day then return null; end if;
 return case when last_day<today then 'previous' else 'current' end;
end; $$;
revoke all on function public.profile_activity_career_status(jsonb,date) from public,anon,authenticated;

create or replace function public.profile_activity_public(a jsonb)
returns jsonb language sql stable set search_path='' as $$
 select (case when a ? 'presentation' then a || jsonb_build_object(
 'title',case when (a->'presentation'->>'title')::boolean then a->>'title' else '' end,
 'organizer',case when (a->'presentation'->>'organizer')::boolean then coalesce(a->>'organizer','') else '' end,
 'period',case when (a->'presentation'->>'period')::boolean then a->>'period' else '' end,
 'description',case when a->'presentation'->>'description'='hidden' then '' else a->>'description' end,
 'learning','') else a end - 'careerStatus') ||
 case when s.status is null then '{}'::jsonb else jsonb_build_object('careerStatus',s.status) end
 from (select public.profile_activity_career_status(a,timezone('Asia/Seoul',now())::date) status) s;
$$;
revoke all on function public.profile_activity_public(jsonb) from public,anon,authenticated;

create or replace function public.profile_activity_has_content(a jsonb)
returns boolean language sql stable set search_path='' as $$
 select not(a ? 'presentation') or exists(
 select 1 from jsonb_each(public.profile_activity_public(a)-array['id','category','presentation','learning','careerStatus']::text[]) e
 where jsonb_typeof(e.value)='string' and btrim(e.value#>>'{}')<>'');
$$;
revoke all on function public.profile_activity_has_content(jsonb) from public,anon,authenticated;
commit;
