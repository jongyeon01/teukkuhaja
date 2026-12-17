-- PRD-권한매트릭스·PRD-API명세 "테이블 읽기"와 Realtime 채널 권한을 검증한다.
begin;
select plan(24);

-- 시드: 방 A(사용자1 참여), 방 B(사용자2 참여), 사용자3은 비참여자
insert into auth.users (id, is_anonymous) values
  ('a0000000-0000-0000-0000-000000000001', true),
  ('a0000000-0000-0000-0000-000000000002', true),
  ('a0000000-0000-0000-0000-000000000003', true);
insert into public.rooms (id, code) values
  ('b0000000-0000-0000-0000-00000000000a', 'AAAAAAAAAAAA'),
  ('b0000000-0000-0000-0000-00000000000b', 'BBBBBBBBBBBB');
insert into public.participants (id, room_id, nickname, age_confirmed_at) values
  ('c0000000-0000-0000-0000-0000000000a1', 'b0000000-0000-0000-0000-00000000000a', '하나', now()),
  ('c0000000-0000-0000-0000-0000000000a2', 'b0000000-0000-0000-0000-00000000000a', '둘', now()),
  ('c0000000-0000-0000-0000-0000000000b1', 'b0000000-0000-0000-0000-00000000000b', '셋', now());
insert into public.participant_sessions (participant_id, user_id, room_id) values
  ('c0000000-0000-0000-0000-0000000000a1', 'a0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-00000000000a'),
  ('c0000000-0000-0000-0000-0000000000b1', 'a0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-00000000000b');
insert into public.ornaments (id, room_id, participant_id, kind, x, y) values
  ('d0000000-0000-0000-0000-0000000000a1', 'b0000000-0000-0000-0000-00000000000a', 'c0000000-0000-0000-0000-0000000000a1', 'ball', 0.1, 0.1),
  ('d0000000-0000-0000-0000-0000000000a2', 'b0000000-0000-0000-0000-00000000000a', 'c0000000-0000-0000-0000-0000000000a2', 'star', 0.2, 0.2),
  ('d0000000-0000-0000-0000-0000000000b1', 'b0000000-0000-0000-0000-00000000000b', 'c0000000-0000-0000-0000-0000000000b1', 'bell', 0.3, 0.3);
insert into public.hidden_ornaments (participant_id, ornament_id) values
  ('c0000000-0000-0000-0000-0000000000a1', 'd0000000-0000-0000-0000-0000000000a2'),
  ('c0000000-0000-0000-0000-0000000000a2', 'd0000000-0000-0000-0000-0000000000a1');

-- 사용자1(방 A 참여자)
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

select results_eq('select code from public.rooms', $$values ('AAAAAAAAAAAA')$$, '참여자: 자기 방만 조회');
select is((select count(*)::int from public.participants), 2, '참여자: 같은 방 참여자 2명만');
select is((select count(*)::int from public.ornaments), 2, '참여자: 같은 방 장식 2개만');
select results_eq('select ornament_id from public.hidden_ornaments',
  $$values ('d0000000-0000-0000-0000-0000000000a2'::uuid)$$, '숨김: 본인 행만 (TC-TREE-008-02)');

-- 노출하지 않는 컬럼 (PRD-API명세: nickname_key, age_confirmed_at, first_ornament_at, co_presence_at)
select throws_ok('select nickname_key from public.participants', '42501', null, 'nickname_key 조회 거부');
select throws_ok('select age_confirmed_at from public.participants', '42501', null, 'age_confirmed_at 조회 거부');
select throws_ok('select first_ornament_at from public.participants', '42501', null, 'first_ornament_at 조회 거부');
select throws_ok('select co_presence_at from public.rooms', '42501', null, 'co_presence_at 조회 거부');

-- 비밀·설문·판정·카운터 테이블은 누구도 조회 불가 (TC-MEAS-001-05, TC-TREE-009-03: 토큰은 get_my_reentry_token으로 본인 것만)
select throws_ok(format('select 1 from public.%I', t), '42501', null, t || ' 조회 거부')
from unnest(array['participant_secrets','participant_sessions','result_actions',
  'survey_responses','survey_receipts','rate_limit_counters','banned_terms']) as t;

select is((select count(*)::int from public.app_settings), 1, 'app_settings는 참여자도 조회');

-- Realtime: 자기 방 채널은 받기·보내기 허용, 다른 방 채널은 거부
select set_config('realtime.topic', 'room:b0000000-0000-0000-0000-00000000000a', true);
select lives_ok(
  $$insert into realtime.messages (topic, extension, event, payload) values (realtime.topic(), 'broadcast', 'cursor', '{}')$$,
  'Realtime: 자기 방 broadcast 송신 허용');
select is((select count(*)::int from realtime.messages where topic = realtime.topic() and event = 'cursor'), 1,
  'Realtime: 자기 방 수신 허용');

select set_config('realtime.topic', 'room:b0000000-0000-0000-0000-00000000000b', true);
select throws_ok(
  $$insert into realtime.messages (topic, extension, event, payload) values (realtime.topic(), 'broadcast', 'cursor', '{}')$$,
  '42501', null, 'Realtime: 다른 방 송신 거부');

select set_config('realtime.topic', 'room:not-a-uuid', true);
select is((select count(*)::int from realtime.messages), 0, 'Realtime: 잘못된 채널 이름은 오류 없이 거부');

-- 사용자3(비참여자) — TC-TREE-001-03
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000003","role":"authenticated"}', true);
select is(
  (select count(*)::int from public.rooms) + (select count(*)::int from public.participants)
  + (select count(*)::int from public.ornaments),
  0, '비참여자: 방·참여자·장식 0행');
select set_config('realtime.topic', 'room:b0000000-0000-0000-0000-00000000000a', true);
select throws_ok(
  $$insert into realtime.messages (topic, extension, event, payload) values (realtime.topic(), 'broadcast', 'cursor', '{}')$$,
  '42501', null, '비참여자: Realtime 송신 거부');

-- 익명 키(anon) — 로그인 전에도 출시 시각은 읽을 수 있다
reset role;
set local role anon;
select is((select count(*)::int from public.app_settings), 1, 'anon: app_settings 조회');
select throws_ok('select 1 from public.rooms', '42501', null, 'anon: rooms 조회 거부');

select * from finish();
rollback;
