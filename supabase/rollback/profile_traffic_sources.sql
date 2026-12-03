-- Stop displaying/collecting attribution while retaining historical event data.
begin;

drop function if exists public.get_admin_profile_traffic(int);

create or replace function public.collect_site_event(p jsonb) returns void language plpgsql security definer set search_path='' as $$
declare v uuid:=(p->>'visitor_id')::uuid; k text:=p->>'kind'; route text:=p->>'path'; c uuid:=nullif(p->>'campaign_id','')::uuid;
begin
 if auth.role() is distinct from 'service_role' then raise exception 'service only'; end if;
 if v is null or (p->>'id') is null or k not in ('pageview','search','contact','share','ad_view','ad_click')
 or route !~ '^(/|/home|/experts|/about|/experts/[0-9a-f-]{36})$' then raise exception 'invalid event'; end if;
 if k in ('ad_view','ad_click') and not exists(select 1 from public.ad_campaigns where id=c and active and (clock_timestamp() at time zone 'Asia/Seoul')::date between starts_on and ends_on) then return; end if;
 if k not in ('ad_view','ad_click') then c:=null; end if;
 perform pg_advisory_xact_lock(hashtextextended(v::text,32454));
 if (select count(*) from public.site_events where visitor_id=v and created_at>clock_timestamp()-interval '1 minute')>=60 then return; end if;
 insert into public.site_events(id,visitor_id,kind,path,referrer,device,campaign_id)
 values((p->>'id')::uuid,v,k,route,left(coalesce(p->>'referrer',''),200),p->>'device',c) on conflict(id) do nothing;
 delete from public.site_events where id in (select id from public.site_events where created_at<clock_timestamp()-interval '90 days' order by created_at limit 1000);
end $$;

commit;
