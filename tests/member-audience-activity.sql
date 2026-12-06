-- For an isolated database. Synthetic auth and traffic rows roll back.
begin;

do $test$
declare
  admin_id uuid;
  member_id uuid := gen_random_uuid();
  member_session uuid := gen_random_uuid();
  admin_session uuid := gen_random_uuid();
  expired_session uuid := gen_random_uuid();
  report jsonb;
  event jsonb;
  denied boolean := false;
begin
  select user_id into admin_id from public.admin_users limit 1;
  if admin_id is null then raise exception 'admin fixture missing'; end if;

  if has_table_privilege('authenticated', 'public.member_login_events', 'select')
     or has_table_privilege('authenticated', 'public.member_login_events', 'insert')
     or has_function_privilege('anon', 'public.record_member_login()', 'execute')
     or has_function_privilege('anon', 'public.get_admin_audience_activity(int)', 'execute')
  then raise exception 'private login statistics grants expanded'; end if;

  insert into auth.users (id) values (member_id);
  insert into auth.sessions (id, user_id, created_at)
  values (member_session, member_id, now()),
         (admin_session, admin_id, now()),
         (expired_session, member_id, now() - interval '1 hour');

  perform set_config('request.jwt.claims', jsonb_build_object(
    'sub', member_id, 'role', 'authenticated', 'session_id', member_session)::text, true);
  perform public.record_member_login();
  perform public.record_member_login();
  begin
    perform public.get_admin_audience_activity(30);
  exception when raise_exception then
    denied := true;
  end;
  if not denied then raise exception 'non-admin could read the report'; end if;

  perform set_config('request.jwt.claims', jsonb_build_object(
    'sub', member_id, 'role', 'authenticated', 'session_id', expired_session)::text, true);
  perform public.record_member_login();
  perform set_config('request.jwt.claims', jsonb_build_object(
    'sub', member_id, 'role', 'authenticated', 'session_id', admin_session)::text, true);
  perform public.record_member_login();
  perform set_config('request.jwt.claims', jsonb_build_object(
    'sub', admin_id, 'role', 'authenticated', 'session_id', admin_session)::text, true);
  perform public.record_member_login();

  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  event := jsonb_build_object('id', gen_random_uuid(), 'visitor_id', gen_random_uuid(),
    'kind', 'pageview', 'path', '/experts/' || gen_random_uuid(), 'referrer', '', 'device', 'mobile');
  perform public.collect_site_event(event);
  perform public.collect_site_event(event || jsonb_build_object('id', gen_random_uuid(), 'audience', 'guest', 'source', 'qr'));
  perform public.collect_site_event(event || jsonb_build_object('id', gen_random_uuid(), 'audience', 'member', 'source', 'share'));

  denied := false;
  begin
    perform public.collect_site_event(event || jsonb_build_object('id', gen_random_uuid(), 'audience', 'admin'));
  exception when check_violation then
    denied := true;
  end;
  if not denied then raise exception 'admin audience was stored'; end if;

  perform set_config('request.jwt.claims', jsonb_build_object('sub', admin_id, 'role', 'authenticated')::text, true);
  report := public.get_admin_audience_activity(1);
  if not report @> '{"visitors":1,"today_visitors":1,"pageviews":2,"member_logins":1,"member_views":1,"guest_views":1,"profile_traffic":[{"source":"qr","views":1},{"source":"share","views":1}]}'::jsonb
     or jsonb_array_length(report->'profile_traffic') <> 2
     or (select count(*) from public.site_events) <> 3
     or (select count(*) from public.member_login_events) <> 1
  then raise exception 'verified visits or login totals incorrect'; end if;

  insert into public.member_login_events (session_digest, login_day)
  values (sha256(convert_to('expired-test-session', 'UTF8')), (now() at time zone 'Asia/Seoul')::date - 90);
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  perform public.purge_expired_site_events();
  if (select count(*) from public.member_login_events) <> 1 then
    raise exception 'login retention job did not expire old rows';
  end if;
end $test$;

rollback;
select 'member login dedup, administrator exclusion, legacy retention, visitor report and expiry passed' as result;
