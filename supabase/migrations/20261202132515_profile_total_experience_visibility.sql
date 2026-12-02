-- Per-profile opt-in aggregate; no private date is added to a public DTO.
create or replace function public.profile_experience_range(period text, today date)
returns daterange language plpgsql immutable set search_path = '' as $$
declare parts text[]; first_day date; last_day date;
date_pattern constant text := '^([0-9]{4}|[0-9]{2})(\s*년\s*[0-9]{1,2}\s*월(\s*[0-9]{1,2}\s*일)?|\s*[./-]\s*[0-9]{1,2}(\s*[./-]\s*[0-9]{1,2})?\s*\.?)$|^[0-9]{6}([0-9]{2})?$';
begin
 parts:=regexp_split_to_array(btrim(coalesce(period,'')), '\s*[~～–—]\s*|\s+-\s+|(?<=^[0-9]{4})-(?=[0-9]{4}$)');
 if cardinality(parts)<>2 then return null; end if;
 -- A month is required, matching the editor's career calculator.
 if not (parts[1] ~ date_pattern) then return null; end if;
 first_day:=public.profile_career_date_boundary(parts[1],false);
 if parts[2] in ('현재','진행 중','진행중') then last_day:=today;
 else
 if not (parts[2] ~ date_pattern) then return null; end if;
 last_day:=public.profile_career_date_boundary(parts[2],false);
 end if;
 if first_day is null or last_day is null or first_day>last_day or extract(year from first_day)<1000 or extract(year from last_day)<1000 then return null; end if;
 return daterange(first_day,last_day+1,'[)');
exception when datetime_field_overflow or invalid_datetime_format then return null;
end $$;
revoke all on function public.profile_experience_range(text,date) from public,anon,authenticated;

create or replace function public.profile_version_experience_years(p_profile uuid, expert jsonb, content jsonb)
returns integer language sql stable set search_path = '' as $$
 with ranges as (
 select public.profile_experience_range(a.value->>'period',(now() at time zone 'UTC')::date) as span
 from jsonb_array_elements(coalesce(content->'activities','[]'::jsonb)) a
 where a.value->>'category'='경력'
 and not (coalesce(content->'excluded','[]'::jsonb) ? ('damoa:'||(a.value->>'id')))
 and public.profile_activity_has_content(a.value)
 union all
 select case when e.start_date is not null and (e.is_current or e.end_date is not null)
 and e.start_date<=case when e.is_current then (now() at time zone 'UTC')::date else e.end_date end
 then daterange(e.start_date,case when e.is_current then (now() at time zone 'UTC')::date else e.end_date end +1,'[)') end
 from public.experiences e join public.profiles p on p.id=e.profile_id
 where e.profile_id=p_profile and e.owner_visible
 and coalesce(expert->'experiences','[]'::jsonb) @> jsonb_build_array(jsonb_build_object(
 'organization_name',e.organization_name,'position',e.position,
 'start_date',case when p.experience_period_visible and e.period_visible then e.start_date else null end,
 'end_date',case when p.experience_period_visible and e.period_visible then e.end_date else null end,
 'is_current',e.is_current,'description',e.description))
 ), merged as (select range_agg(span) as spans from ranges where span is not null)
 select case when content->'totalExperiencePublic'='true'::jsonb then
 (select round(sum(upper(span)-lower(span))/365.25)::integer from merged cross join lateral unnest(spans) as span)
 else null end;
$$;
revoke all on function public.profile_version_experience_years(uuid,jsonb,jsonb) from public,anon,authenticated;

CREATE OR REPLACE FUNCTION public.profile_version_content_valid(v jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
begin
 if jsonb_typeof(v) is distinct from 'object' or octet_length(v::text)>300000 then return false; end if;
 if v ? 'totalExperiencePublic' and jsonb_typeof(v->'totalExperiencePublic') is distinct from 'boolean' then return false; end if;
 if v ? 'contactInquiry' and not public.profile_contact_inquiry_valid(v->'contactInquiry') then return false; end if;
 if not public.profile_version_content_valid_introduction(v-'detailDocument'-'contactInquiry'-'totalExperiencePublic') then return false; end if;
 return not (v ? 'detailDocument') or public.profile_detail_document_valid(v->'detailDocument');
exception when others then return false;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.get_representative_profiles(p_profile_ids uuid[])
 RETURNS TABLE(profile_id uuid, content jsonb, expert jsonb, gallery jsonb)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 with raw(profile_id,content,expert,gallery) as (
 select v.profile_id,v.published_content,
 v.published_expert || jsonb_build_object(
 'licenses',d.licenses,
 'experiences',coalesce((select jsonb_agg(x.value) from jsonb_array_elements(v.published_expert->'experiences') x where d.experiences @> jsonb_build_array(x.value)),'[]'::jsonb),
 'academic_records',coalesce((select jsonb_agg(x.value) from jsonb_array_elements(v.published_expert->'academic_records') x where d.academic_records @> jsonb_build_array(x.value)),'[]'::jsonb),
 'educations',coalesce((select jsonb_agg(x.value) from jsonb_array_elements(v.published_expert->'educations') x where d.educations @> jsonb_build_array(x.value)),'[]'::jsonb),
 'professions',coalesce((select jsonb_agg(x.value) from jsonb_array_elements(v.published_expert->'professions') x where d.professions @> jsonb_build_array(x.value)),'[]'::jsonb),
 'specialties',coalesce((select jsonb_agg(x.value) from jsonb_array_elements(v.published_expert->'specialties') x where d.specialties @> jsonb_build_array(x.value)),'[]'::jsonb),
 'total_experience_years',case when v.published_expert->'experiences'=d.experiences then v.published_expert->'total_experience_years' else null end,
 'workplace_region',case when d.workplace_region is not null then v.published_expert->'workplace_region' else null end,
 'workplace_center_name',case when d.workplace_center_name is not null then v.published_expert->'workplace_center_name' else null end,
 'workplace_phone',case when d.workplace_phone is not null then v.published_expert->'workplace_phone' else null end,
 'workplace_address',case when d.workplace_address is not null then v.published_expert->'workplace_address' else null end,
 'workplace_address_detail',case when d.workplace_address_detail is not null then v.published_expert->'workplace_address_detail' else null end,
 'workplace_website_url',case when d.workplace_website_url is not null then v.published_expert->'workplace_website_url' else null end,
 'workplace_external_contact_url',case when d.workplace_external_contact_url is not null then v.published_expert->'workplace_external_contact_url' else null end
 ),
 coalesce((select jsonb_agg(img.value) from jsonb_array_elements(coalesce(v.published_gallery,'[]'::jsonb)) img join public.profile_gallery_images g on g.id::text=img.value->>'id' and g.profile_id=v.profile_id and g.owner_visible),'[]'::jsonb)
 from public.profile_versions v join public.profiles p on p.id=v.profile_id
 join public.public_expert_detail d on d.id=p.id
 where v.is_representative and v.profile_id=any(p_profile_ids)
 and p.is_public and p.owner_visible and p.verification_status='approved' and p.suspended_at is null and p.deletion_requested_at is null
 ), visible as (
 select r.*,public.profile_version_visible_expert(r.expert,r.content) as safe_expert,
 coalesce((select jsonb_agg(public.profile_activity_public(a.value) order by a.ordinality) from jsonb_array_elements(r.content->'activities') with ordinality a where not(coalesce(r.content->'excluded','[]'::jsonb) ? ('damoa:'||(a.value->>'id'))) and public.profile_activity_has_content(a.value)),'[]'::jsonb) as safe_activities
 from raw r
 ), summarized as (
 select v.*,case when v.content ? 'totalExperiencePublic' then
 v.safe_expert || jsonb_build_object('total_experience_years',
 case when v.content->'totalExperiencePublic'='true'::jsonb then public.profile_version_experience_years(v.profile_id,v.safe_expert,v.content) else null end)
 else v.safe_expert end as summarized_expert from visible v
 )
 select profile_id,jsonb_build_object(
 'headline',content->'headline',
 'introduction',case when coalesce(content->'excluded','[]'::jsonb) ? 'introduction:0' then '""'::jsonb else content->'introduction' end,
 'sections',content->'sections',
 'activities',safe_activities,
 'order',public.profile_version_public_order(content->'order',safe_expert,safe_activities)
 ) || case when safe_expert->'introduction_document' is not null and safe_expert->'introduction_document'<>'null'::jsonb then jsonb_build_object('introductionDocument',safe_expert->'introduction_document') else '{}'::jsonb end || case when safe_expert->'detail_document' is not null and safe_expert->'detail_document'<>'null'::jsonb then jsonb_build_object('detailDocument',safe_expert->'detail_document') else '{}'::jsonb end || case when content ? 'activityRegion' then jsonb_build_object('activityRegion',content->'activityRegion') else '{}'::jsonb end || case when content ? 'totalExperiencePublic' then jsonb_build_object('totalExperiencePublic',content->'totalExperiencePublic') else '{}'::jsonb end,summarized_expert,case when content->'sections' ? 'gallery' then gallery else '[]'::jsonb end
 from summarized;

$function$
;
