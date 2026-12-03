-- Existing untagged events keep their referrer-based attribution.
begin;

alter table public.site_events
  add column if not exists traffic_source text check (
    traffic_source is null or (
      traffic_source in (
      'share', 'qr', 'qr-card', 'qr-poster', 'qr-event',
      'kakao', 'instagram', 'naver-blog', 'internal'
      )
      and kind in ('pageview', 'contact')
      and path ~ '^/experts/[0-9a-f-]{36}$'
    )
  );

create or replace function public.collect_site_event(p jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v uuid := (p->>'visitor_id')::uuid;
  k text := p->>'kind';
  route text := p->>'path';
  c uuid := nullif(p->>'campaign_id', '')::uuid;
  source text := p->>'source';
begin
  if auth.role() is distinct from 'service_role' then raise exception 'service only'; end if;
  if v is null or (p->>'id') is null
     or k not in ('pageview', 'search', 'contact', 'share', 'ad_view', 'ad_click')
     or route !~ '^(/|/home|/experts|/about|/experts/[0-9a-f-]{36})$'
  then raise exception 'invalid event'; end if;
  if k in ('ad_view', 'ad_click') and not exists (
    select 1 from public.ad_campaigns
    where id = c and active
      and (clock_timestamp() at time zone 'Asia/Seoul')::date between starts_on and ends_on
  ) then return; end if;
  if k not in ('ad_view', 'ad_click') then c := null; end if;

  perform pg_advisory_xact_lock(hashtextextended(v::text, 32454));
  if (select count(*) from public.site_events
      where visitor_id = v and created_at > clock_timestamp() - interval '1 minute') >= 60
  then return; end if;

  insert into public.site_events (id, visitor_id, kind, path, referrer, device, campaign_id, traffic_source)
  values ((p->>'id')::uuid, v, k, route, left(coalesce(p->>'referrer', ''), 200), p->>'device', c, source)
  on conflict (id) do nothing;

  -- Keep the existing retention and cleanup behavior.
  delete from public.site_events where id in (
    select id from public.site_events
    where created_at < clock_timestamp() - interval '90 days'
    order by created_at limit 1000
  );
end $$;

create function public.get_admin_profile_traffic(p_days int default 30)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare since_at timestamptz;
begin
  if auth.uid() is null or not public.is_admin(auth.uid()) then
    raise exception '관리자만 조회할 수 있습니다.';
  end if;
  if p_days is null or p_days not in (1, 7, 30) then
    raise exception '조회 기간을 확인해주세요.';
  end if;
  since_at := ((now() at time zone 'Asia/Seoul')::date - (p_days - 1))::timestamp at time zone 'Asia/Seoul';

  return (
    with attributed as (
      select visitor_id, kind,
        case
          when traffic_source <> 'share' then traffic_source
          when lower(referrer) ~ '(^|\.)instagram\.com$' then 'instagram'
          when lower(referrer) in ('open.kakao.com', 'talk.kakao.com', 'com.kakao.talk') then 'kakao'
          when lower(referrer) ~ '(^|\.)blog\.naver\.com$' then 'naver-blog'
          when lower(referrer) ~ '(^|\.)search\.naver\.com$' then 'naver-search'
          when lower(referrer) ~ '(^|\.)google\.(com|[a-z]{2}|co\.[a-z]{2})$' then 'google'
          when traffic_source = 'share' then 'share'
          when referrer = '' then 'direct'
          else 'referral'
        end as source
      from public.site_events
      where created_at >= since_at and kind in ('pageview', 'contact')
        and path ~ '^/experts/[0-9a-f-]{36}$'
    ), counts as (
      select source,
        count(distinct visitor_id) filter (where kind = 'pageview') as visitors,
        count(*) filter (where kind = 'pageview') as views,
        count(*) filter (where kind = 'contact') as contacts
      from attributed
      group by source
    )
    select coalesce(jsonb_agg(counts order by views desc, contacts desc, source), '[]'::jsonb)
    from counts
  );
end $$;

revoke all on function public.get_admin_profile_traffic(int) from public, anon, authenticated, service_role;
grant execute on function public.get_admin_profile_traffic(int) to authenticated;

commit;
