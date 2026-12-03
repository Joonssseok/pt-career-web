-- Run against an isolated database with an admin fixture. All writes roll back.
begin;

do $test$
declare
  admin_uid uuid;
  browser_id uuid := gen_random_uuid();
  other_browser uuid := gen_random_uuid();
  profile_path text := '/experts/' || gen_random_uuid();
  event_id uuid := gen_random_uuid();
  event jsonb;
  report jsonb;
  channel jsonb;
  denied boolean := false;
begin
  select user_id into admin_uid from public.admin_users limit 1;
  if admin_uid is null then raise exception 'admin fixture missing'; end if;

  if has_function_privilege('anon', 'public.get_admin_profile_traffic(int)', 'execute')
    or has_function_privilege('authenticated', 'public.collect_site_event(jsonb)', 'execute')
    or has_table_privilege('authenticated', 'public.site_events', 'select')
  then raise exception 'analytics privileges expanded'; end if;

  perform set_config('request.jwt.claims', jsonb_build_object('sub', gen_random_uuid(), 'role', 'authenticated')::text, true);
  begin
    perform public.get_admin_profile_traffic(30);
  exception when raise_exception then
    denied := true;
  end;
  if not denied then raise exception 'non-admin channel data disclosed'; end if;

  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  event := jsonb_build_object(
    'id', event_id, 'visitor_id', browser_id, 'kind', 'pageview',
    'path', profile_path, 'referrer', 'blog.naver.com', 'device', 'mobile', 'source', 'qr-card'
  );
  perform public.collect_site_event(event);
  perform public.collect_site_event(event);
  perform public.collect_site_event(event || jsonb_build_object('id', gen_random_uuid()));
  perform public.collect_site_event(event || jsonb_build_object('id', gen_random_uuid(), 'kind', 'contact'));
  perform public.collect_site_event(event || jsonb_build_object('id', gen_random_uuid(), 'visitor_id', other_browser));
  perform public.collect_site_event((event - 'source') || jsonb_build_object('id', gen_random_uuid()));
  perform public.collect_site_event((event - 'source') || jsonb_build_object('id', gen_random_uuid(), 'referrer', ''));
  perform public.collect_site_event((event - 'source') || jsonb_build_object('id', gen_random_uuid(), 'path', '/home'));
  perform public.collect_site_event(event || jsonb_build_object('id', gen_random_uuid(), 'source', 'share', 'referrer', 'l.instagram.com'));
  perform public.collect_site_event(event || jsonb_build_object('id', gen_random_uuid(), 'source', 'share', 'referrer', 'l.instagram.com', 'kind', 'contact'));
  perform public.collect_site_event(event || jsonb_build_object('id', gen_random_uuid(), 'source', 'share', 'referrer', 'com.kakao.talk'));
  perform public.collect_site_event(event || jsonb_build_object('id', gen_random_uuid(), 'source', 'share', 'referrer', ''));
  perform public.collect_site_event(event || jsonb_build_object('id', gen_random_uuid(), 'source', 'share', 'referrer', 'instagram.com.example.invalid'));
  if (select count(*) from public.site_events where id = event_id) <> 1 then
    raise exception 'duplicate event was collected';
  end if;

  denied := false;
  begin
    perform public.collect_site_event(event || jsonb_build_object('id', gen_random_uuid(), 'source', 'unapproved'));
  exception when check_violation then
    denied := true;
  end;
  if not denied then raise exception 'unsupported source was collected'; end if;

  update public.site_events set created_at = now() - interval '8 days'
  where visitor_id = other_browser;

  perform set_config('request.jwt.claims', jsonb_build_object('sub', admin_uid, 'role', 'authenticated')::text, true);
  report := public.get_admin_profile_traffic(30);
  select row into channel from jsonb_array_elements(report) as rows(row) where row->>'source' = 'qr-card';
  if channel is distinct from '{"source":"qr-card","visitors":2,"views":3,"contacts":1}'::jsonb then
    raise exception 'wrong QR attribution or browser count';
  end if;
  if not report @> '[{"source":"naver-blog","visitors":1,"views":1,"contacts":0},{"source":"direct","visitors":1,"views":1,"contacts":0}]'::jsonb then
    raise exception 'legacy referrer/direct events were lost or non-profile visits included';
  end if;
  if not report @> '[{"source":"instagram","visitors":1,"views":1,"contacts":1},{"source":"kakao","visitors":1,"views":1,"contacts":0},{"source":"share","visitors":1,"views":2,"contacts":0}]'::jsonb then
    raise exception 'general shares did not prefer verified referrer patterns or fall back to share';
  end if;
  report := public.get_admin_profile_traffic(7);
  if not report @> '[{"source":"qr-card","visitors":1,"views":2,"contacts":1}]'::jsonb then
    raise exception 'wrong date range';
  end if;
end $test$;

rollback;
select 'profile traffic collection, attribution, deduplication, dates and administrator permissions passed' as result;
