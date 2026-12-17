-- 판정 기록·설문·일괄 삭제 RPC(PRD-API명세, BR-013, REQ-PURGE-001).
begin;
select plan(13);

create function pg_temp.as_user(p_id text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated')::text, true);
$$;

insert into auth.users (id, is_anonymous)
select ('a0000000-0000-0000-0000-00000000000' || n)::uuid, true from generate_series(1, 2) n;
create temp table r (k text primary key, v jsonb);
grant all on r to authenticated;

set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
insert into r select 'room', public.create_room('하나', true);

-- 동시 접속 최초 시각은 한 번만 기록
select lives_ok(format('select public.mark_co_presence(%L)', (select v->>'room_code' from r where k = 'room')), 'co_presence 기록');
reset role;
insert into r select 'co1', to_jsonb(co_presence_at) from public.rooms;
set local role authenticated;
select lives_ok(format('select public.mark_co_presence(%L)', (select v->>'room_code' from r where k = 'room')), 'co_presence 재호출');
reset role;
select is((select to_jsonb(co_presence_at) from public.rooms), (select v from r where k = 'co1'), 'co_presence는 처음 값 유지');
set local role authenticated;

-- 결과 행동은 종류별 최초 1회 (TC-MEAS-001-03: 저장 3회 → 1행)
select lives_ok(format('select public.record_result_action(%L, %L) from generate_series(1, 3)', (select v->>'room_code' from r where k = 'room'), 'image_saved'),
  'result_action 3회 호출');
select throws_ok(format('select public.record_result_action(%L, %L)', (select v->>'room_code' from r where k = 'room'), 'clicked'),
  'P0001', 'ERR-TREE-006', 'result_action: 잘못된 종류');
reset role;
select is((select count(*)::int from public.result_actions), 1, 'result_action 1행');

-- 설문(BR-013): 출시 시각 기록 전에는 거부
set local role authenticated;
select throws_ok(format('select public.submit_survey(%L, 5::smallint, 5::smallint, 5::smallint, 5::smallint)', (select v->>'room_code' from r where k = 'room')),
  'P0001', 'ERR-SURVEY-001', '설문: 출시 전 거부');
reset role;
update public.app_settings set launched_at = now() - interval '1 hour';
set local role authenticated;
select throws_ok(format('select public.submit_survey(%L, 6::smallint, 5::smallint, 5::smallint, 5::smallint)', (select v->>'room_code' from r where k = 'room')),
  'P0001', 'ERR-SURVEY-002', '설문: 범위 밖 값');
select lives_ok(format('select public.submit_survey(%L, 4::smallint, 5::smallint, 3::smallint, 5::smallint)', (select v->>'room_code' from r where k = 'room')), '설문: 접수');
select throws_ok(format('select public.submit_survey(%L, 4::smallint, 5::smallint, 3::smallint, 5::smallint)', (select v->>'room_code' from r where k = 'room')),
  'P0001', 'ERR-SURVEY-002', '설문: 같은 브라우저 중복 거부');
select pg_temp.as_user('a0000000-0000-0000-0000-000000000002');
insert into r select 'p2', public.join_room((select v->>'room_code' from r where k = 'room'), '둘', true);
reset role;
create or replace function private.survey_end_at() returns timestamptz language sql stable as $$ select now() - interval '1 second' $$;
set local role authenticated;
select throws_ok(format('select public.submit_survey(%L, 4::smallint, 5::smallint, 3::smallint, 5::smallint)', (select v->>'room_code' from r where k = 'room')),
  'P0001', 'ERR-SURVEY-001', '설문: 종료 시각 이후 거부');

-- 시즌 종료 일괄 삭제(TC-PURGE-001-01): public 행과 익명 사용자 0
reset role;
select is(public.purge_season(), '{"deleted_rooms": 1, "deleted_users": 2}'::jsonb, 'purge: 삭제 건수');
select is(
  (select count(*)::int from public.rooms) + (select count(*)::int from public.participants)
  + (select count(*)::int from public.survey_responses) + (select count(*)::int from auth.users where is_anonymous),
  0, 'purge: 방·참여자·설문·익명 사용자 0');

select * from finish();
rollback;
