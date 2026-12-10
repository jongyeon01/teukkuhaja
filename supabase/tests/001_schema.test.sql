-- PRD-데이터모델의 테이블·제약·CASCADE·쓰기 권한 회수를 검증한다.
begin;
select plan(29);

-- 테이블 존재 (PRD-데이터모델 ERD + 보조 테이블)
select has_table('public', t, t || ' 존재')
from unnest(array[
  'rooms','participants','participant_secrets','participant_sessions','ornaments',
  'hidden_ornaments','result_actions','survey_responses','survey_receipts',
  'rate_limit_counters','app_settings','banned_terms'
]) as t;

-- 모든 public 테이블에 RLS가 켜져 있어야 정책이 없는 테이블은 전부 거부된다
select is(
  (select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity),
  0, 'public 테이블 전부 RLS 켜짐');

-- 클라이언트 역할에는 쓰기 권한이 없다 (모든 쓰기는 RPC로만)
select is(
  (select count(*)::int from information_schema.role_table_grants
   where table_schema = 'public' and grantee in ('anon', 'authenticated')
     and privilege_type in ('INSERT', 'UPDATE', 'DELETE', 'TRUNCATE')),
  0, 'anon·authenticated 쓰기 권한 없음');

-- 시드
insert into auth.users (id, is_anonymous) values
  ('a0000000-0000-0000-0000-000000000001', true),
  ('a0000000-0000-0000-0000-000000000002', true);
insert into public.rooms (id, code) values
  ('b0000000-0000-0000-0000-000000000001', 'ABCDEFGHJKLM');
insert into public.participants (id, room_id, nickname, age_confirmed_at) values
  ('c0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', 'Tree Kid', now());
insert into public.participant_secrets (participant_id, reentry_token) values
  ('c0000000-0000-0000-0000-000000000001', 'token-1');
insert into public.participant_sessions (participant_id, user_id, room_id) values
  ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001');
insert into public.ornaments (id, room_id, participant_id, kind, x, y, message) values
  ('d0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001',
   'c0000000-0000-0000-0000-000000000001', 'ball', 0.5, 0.5, '메리 크리스마스');

-- 닉네임 정규화 키: 공백 제거 + 소문자 (BR-005)
select is(
  (select nickname_key from public.participants where id = 'c0000000-0000-0000-0000-000000000001'),
  'treekid', 'nickname_key = 공백 제거 + 소문자');

select throws_ok(
  $$insert into public.participants (room_id, nickname, age_confirmed_at)
    values ('b0000000-0000-0000-0000-000000000001', ' TREE  kid ', now())$$,
  '23505', null, '같은 방 정규화 닉네임 중복 거부');

select throws_ok(
  $$insert into public.participants (room_id, nickname) values ('b0000000-0000-0000-0000-000000000001', '연령미확인')$$,
  '23502', null, 'age_confirmed_at 없으면 거부 (BR-004)');

select throws_ok(
  $$insert into public.rooms (code) values ('short')$$,
  '23514', null, '방 코드는 12자 base58');

select throws_ok(
  $$insert into public.participant_sessions (participant_id, user_id, room_id)
    values (gen_random_uuid(), 'a0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000001')$$,
  '23503', null, '없는 참여자 세션 거부 (FK)');

select throws_ok(
  $$insert into public.participant_sessions (participant_id, user_id, room_id)
    values ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001')$$,
  '23505', null, '한 브라우저는 한 방에서 한 참여자');

select throws_ok(
  $$insert into public.ornaments (room_id, participant_id, kind, x, y)
    values ('b0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'ball', 1.2, 0.5)$$,
  '23514', null, '좌표 0~1 밖 거부');

select throws_ok(
  $$insert into public.ornaments (room_id, participant_id, kind, x, y)
    values ('b0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'Ball!', 0.1, 0.1)$$,
  '23514', null, '장식 kind 형식 거부');

select throws_ok(
  $$insert into public.survey_responses (room_id, q1, q2, q3, q4)
    values ('b0000000-0000-0000-0000-000000000001', 0, 3, 3, 3)$$,
  '23514', null, '설문 1~5 밖 거부');

select throws_ok(
  $$insert into public.result_actions (participant_id, kind, room_id)
    values ('c0000000-0000-0000-0000-000000000001', 'clicked', 'b0000000-0000-0000-0000-000000000001')$$,
  '23514', null, 'result_actions kind 제한');

select throws_ok(
  $$insert into public.banned_terms (term, kind) values ('x', 'maybe')$$,
  '23514', null, 'banned_terms kind 제한');

select throws_ok(
  $$insert into public.app_settings (id) values (false)$$,
  '23514', null, 'app_settings는 단일 행');

-- 개인정보 삭제 런북(PRD-관측성_운영): 참여자 삭제 시 연관 행이 함께 지워진다
delete from public.participants where id = 'c0000000-0000-0000-0000-000000000001';
select is(
  (select count(*)::int from public.participant_secrets where participant_id = 'c0000000-0000-0000-0000-000000000001')
  + (select count(*)::int from public.participant_sessions where participant_id = 'c0000000-0000-0000-0000-000000000001')
  + (select count(*)::int from public.ornaments where participant_id = 'c0000000-0000-0000-0000-000000000001'),
  0, '참여자 삭제 → 비밀값·세션·장식 CASCADE');

-- 익명 사용자 삭제 시 설문 접수 기록이 함께 지워진다
insert into public.survey_receipts (room_id, user_id) values
  ('b0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002');
delete from auth.users where id = 'a0000000-0000-0000-0000-000000000002';
select is(
  (select count(*)::int from public.survey_receipts where user_id = 'a0000000-0000-0000-0000-000000000002'),
  0, 'auth.users 삭제 → survey_receipts CASCADE');

-- 방 삭제 시 남은 행이 없다 (시즌 종료 일괄 삭제의 기반)
delete from public.rooms where id = 'b0000000-0000-0000-0000-000000000001';
select is(
  (select count(*)::int from public.participants where room_id = 'b0000000-0000-0000-0000-000000000001'),
  0, '방 삭제 → 참여자 CASCADE');

select * from finish();
rollback;
