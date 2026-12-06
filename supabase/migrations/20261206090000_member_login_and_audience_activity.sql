-- Old activity is retained. The visitor report uses events with a server-verified audience.
begin;

alter table public.site_events
  add column audience text check (audience in ('member', 'guest'));

alter table public.site_collection_settings
  add column audience_started_at timestamptz not null default clock_timestamp();

create table public.member_login_events (
  session_digest bytea primary key,
  login_day date not null
);
create index member_login_events_day on public.member_login_events(login_day);
alter table public.member_login_events enable row level security;
revoke all on public.member_login_events from public, anon, authenticated, service_role;

create or replace function public.collect_site_event(p jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v uuid := (p->>'visitor_id')::uuid;
  k text := p->>'kind';
  route text := p->>'path';
  c uuid := nullif(p->>'campaign_id', '')::uuid;
  source text := p->>'source';
  audience text := p->>'audience';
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

  insert into public.site_events (id, visitor_id, kind, path, referrer, device, campaign_id, traffic_source, audience)
  values ((p->>'id')::uuid, v, k, route, left(coalesce(p->>'referrer', ''), 200), p->>'device', c, source, audience)
  on conflict (id) do nothing;

  -- Keep the existing retention and cleanup behavior.
  delete from public.site_events where id in (
    select id from public.site_events
    where created_at < clock_timestamp() - interval '90 days'
    order by created_at limit 1000
  );
end $$;

-- Only a freshly created, verified session belonging to the caller can add a login.
create function public.record_member_login()
returns void language plpgsql security definer set search_path = '' as $$
declare
  member_id uuid := auth.uid();
  session_key text := auth.jwt()->>'session_id';
  signed_in_at timestamptz;
begin
  if member_id is null or public.is_admin(member_id)
     or session_key is null or session_key !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
  then return; end if;

  select created_at into signed_in_at from auth.sessions
  where id = session_key::uuid and user_id = member_id
    and created_at >= now() - interval '10 minutes'
    and created_at >= (select audience_started_at from public.site_collection_settings where id);
  if signed_in_at is null then return; end if;

  insert into public.member_login_events (session_digest, login_day)
  values (sha256(convert_to(session_key, 'UTF8')), (signed_in_at at time zone 'Asia/Seoul')::date)
  on conflict (session_digest) do nothing;
end $$;

revoke all on function public.record_member_login() from public, anon, authenticated, service_role;
grant execute on function public.record_member_login() to authenticated;

create function public.get_admin_audience_activity(p_days int default 30)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  since_day date;
  since_at timestamptz;
begin
  if auth.uid() is null or not public.is_admin(auth.uid()) then
    raise exception '관리자만 조회할 수 있습니다.';
  end if;
  if p_days is null or p_days not in (1, 7, 30) then
    raise exception '조회 기간을 확인해주세요.';
  end if;
  since_day := (now() at time zone 'Asia/Seoul')::date - (p_days - 1);
  since_at := since_day::timestamp at time zone 'Asia/Seoul';

  return (
    with eligible as (
      select kind, path, created_at, visitor_id, device, referrer, audience, traffic_source
      from public.site_events where created_at >= since_at and audience is not null
    ), profile_events as (
      select kind, visitor_id,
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
      from eligible where kind in ('pageview', 'contact') and path ~ '^/experts/[0-9a-f-]{36}$'
    )
    select jsonb_build_object(
      'started_at', (select audience_started_at from public.site_collection_settings where id),
      'visitors', count(distinct visitor_id) filter (where kind = 'pageview'),
      'today_visitors', count(distinct visitor_id) filter (
        where kind = 'pageview'
          and (created_at at time zone 'Asia/Seoul')::date = (now() at time zone 'Asia/Seoul')::date
      ),
      'pageviews', count(*) filter (where kind = 'pageview'),
      'member_views', count(*) filter (where kind = 'pageview' and audience = 'member'),
      'guest_views', count(*) filter (where kind = 'pageview' and audience = 'guest'),
      'member_logins', (select count(*) from public.member_login_events where login_day >= since_day),
      'daily', (select coalesce(jsonb_agg(d order by day), '[]'::jsonb) from (
        select (created_at at time zone 'Asia/Seoul')::date as day, count(*) as views,
          count(distinct visitor_id) as visitors
        from eligible where kind = 'pageview' group by 1
      ) d),
      'paths', (select coalesce(jsonb_agg(p order by views desc, path), '[]'::jsonb) from (
        select path, count(*) as views from eligible where kind = 'pageview' group by path
        order by views desc, path limit 20
      ) p),
      'devices', (select coalesce(jsonb_agg(d order by views desc, device), '[]'::jsonb) from (
        select device, count(*) as views from eligible where kind = 'pageview' group by device
      ) d),
      'referrers', (select coalesce(jsonb_agg(r order by views desc, referrer), '[]'::jsonb) from (
        select referrer, count(*) as views from eligible where kind = 'pageview' group by referrer
        order by views desc, referrer limit 20
      ) r),
      'events', (select coalesce(jsonb_agg(e order by kind), '[]'::jsonb) from (
        select kind, count(*) as total from eligible where kind <> 'pageview' group by kind
      ) e),
      'profile_traffic', (select coalesce(jsonb_agg(p order by views desc, contacts desc, source), '[]'::jsonb) from (
        select source, count(distinct visitor_id) filter (where kind = 'pageview') as visitors,
          count(*) filter (where kind = 'pageview') as views,
          count(*) filter (where kind = 'contact') as contacts
        from profile_events group by source
      ) p)
    ) from eligible
  );
end $$;

revoke all on function public.get_admin_audience_activity(int) from public, anon, authenticated, service_role;
grant execute on function public.get_admin_audience_activity(int) to authenticated;

create or replace function public.purge_expired_site_events()
returns bigint language plpgsql security definer set search_path = '' as $$
declare removed bigint;
begin
  if auth.role() is distinct from 'service_role' then raise exception 'service only'; end if;
  delete from public.site_events where created_at < clock_timestamp() - interval '90 days';
  get diagnostics removed = row_count;
  delete from public.member_login_events where login_day < (now() at time zone 'Asia/Seoul')::date - 89;
  return removed;
end $$;

commit;
