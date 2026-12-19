-- 트리 RPC(PRD-API명세): place/update/delete_ornament, toggle_lights, set_hidden, Realtime 브로드캐스트.
begin;
select plan(27);

create function pg_temp.as_user(p_id text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated')::text, true);
$$;

insert into public.banned_terms (term, kind) values ('시발', 'ban'), ('시발점', 'allow') on conflict do nothing;
insert into auth.users (id, is_anonymous)
select ('a0000000-0000-0000-0000-00000000000' || n)::uuid, true from generate_series(1, 3) n;
create temp table r (k text primary key, v jsonb);
grant all on r to authenticated;

set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
insert into r select 'room', public.create_room('하나', true);
select pg_temp.as_user('a0000000-0000-0000-0000-000000000002');
insert into r select 'p2', public.join_room((select v->>'room_code' from r where k = 'room'), '둘', true);

-- 장식 놓기 (사용자1)
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
insert into r select 'o1', to_jsonb(public.place_ornament((select v->>'room_code' from r where k = 'room'), 'ball', 0.5, 0.5, '  메리 크리스마스  '));
select is((select v->>'message' from r where k = 'o1'), '메리 크리스마스', 'place: 메시지 앞뒤 공백 제거');
select is(to_jsonb(public.place_ornament((select v->>'room_code' from r where k = 'room'), 'star', 0.2, 0.3, '   '))->>'message',
  null, 'place: 공백만 메시지는 메시지 없음');
select throws_ok(format('select public.place_ornament(%L, %L, 0.5, 0.5, null)', (select v->>'room_code' from r where k = 'room'), 'rocket'),
  'P0001', 'ERR-TREE-006', 'place: 카탈로그 밖 장식 종류');
-- private 함수는 authenticated에 실행 권한이 없으므로 이 검사만 소유자 역할로 돌린다
reset role;
select lives_ok($$select private.check_ornament_input(k, 0.5, 0.5) from unnest(array[
  'ball','star','bell','cane','gift','sock','snowman','cookie','hat','holly','mitten','snowflake']) k$$,
  'place: 카탈로그 12종 모두 허용');
set local role authenticated;
select throws_ok(format('select public.place_ornament(%L, %L, 1.5, 0.5, null)', (select v->>'room_code' from r where k = 'room'), 'ball'),
  'P0001', 'ERR-TREE-006', 'place: 좌표 범위 밖');
select throws_ok(format('select public.place_ornament(%L, %L, 0.5, 0.5, %L)', (select v->>'room_code' from r where k = 'room'), 'ball', repeat('가', 101)),
  'P0001', 'ERR-TREE-002', 'place: 101자 메시지 (TC-TREE-004-02)');
select lives_ok(format('select public.place_ornament(%L, %L, 0.5, 0.5, %L)', (select v->>'room_code' from r where k = 'room'), 'ball', repeat('가', 100)),
  'place: 100자 메시지 허용 (TC-TREE-004-01)');
select throws_ok(format('select public.place_ornament(%L, %L, 0.5, 0.5, %L)', (select v->>'room_code' from r where k = 'room'), 'ball', '시 발'),
  'P0001', 'ERR-TREE-003', 'place: 금칙어 우회 표기 (TC-TREE-004-03)');
select lives_ok(format('select public.place_ornament(%L, %L, 0.5, 0.5, %L)', (select v->>'room_code' from r where k = 'room'), 'ball', '시발점에서 만나'),
  'place: 예외어 허용 (TC-TREE-004-03)');
select is(to_jsonb(public.place_ornament((select v->>'room_code' from r where k = 'room'), 'gift', 0.4, 0.4, E'\u3164\u200B'))->>'message',
  null, 'place: 보이지 않는 문자만인 메시지는 메시지 없음');
select throws_ok(format('select public.place_ornament(%L, %L, 0.5, 0.5, %L)', (select v->>'room_code' from r where k = 'room'), 'ball', E'시\u3164발'),
  'P0001', 'ERR-TREE-003', 'place: 한글 채움 끼운 금칙어 거부');

-- 보유 20개(BR-015): 지금 5개 → 15개 더 놓고 21번째 거부
select lives_ok(format('select public.place_ornament(%L, %L, 0.1, 0.1, null) from generate_series(1, 15)', (select v->>'room_code' from r where k = 'room'), 'bell'),
  'place: 20개까지 허용');
select throws_ok(format('select public.place_ornament(%L, %L, 0.1, 0.1, null)', (select v->>'room_code' from r where k = 'room'), 'bell'),
  'P0001', 'ERR-TREE-004', 'place: 21번째 거부 (BR-015)');

-- 다른 참여자의 장식 조작 거부(BR-006)
select pg_temp.as_user('a0000000-0000-0000-0000-000000000002');
select throws_ok(format('select public.update_ornament(%L, 0.9, 0.9, null)', (select v->>'id' from r where k = 'o1')),
  'P0001', 'ERR-TREE-001', 'update: 남의 장식 거부 (TC-TREE-003-03)');
select throws_ok(format('select public.delete_ornament(%L)', (select v->>'id' from r where k = 'o1')),
  'P0001', 'ERR-TREE-001', 'delete: 남의 장식 거부');

-- 숨기기(BR-009): 남의 장식은 숨기고 해제, 내 장식은 무시
select lives_ok(format('select public.set_hidden(%L, true)', (select v->>'id' from r where k = 'o1')), 'set_hidden: 남의 장식 숨김');
select is((select count(*)::int from public.hidden_ornaments), 1, 'set_hidden: 본인 숨김 1행');
select lives_ok(format('select public.set_hidden(%L, false)', (select v->>'id' from r where k = 'o1')), 'set_hidden: 숨김 해제');
select is((select count(*)::int from public.hidden_ornaments), 0, 'set_hidden: 해제 후 0행');

-- 본인 수정·삭제
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
select is(to_jsonb(public.update_ornament((select (v->>'id')::uuid from r where k = 'o1'), 0.7, null, ''))->>'message',
  null, 'update: 빈 문자열은 메시지 삭제');
select lives_ok(format('select public.delete_ornament(%L)', (select v->>'id' from r where k = 'o1')), 'delete: 본인 장식');
select throws_ok(format('select public.delete_ornament(%L)', (select v->>'id' from r where k = 'o1')),
  'P0001', 'ERR-TREE-005', 'delete: 이미 지워진 장식');

-- 조명(BR-008): 바꾸면 changed=true, 1초 안의 재요청은 무시
select is(public.toggle_lights((select v->>'room_code' from r where k = 'room'), true),
  '{"changed": true, "lights_on": true}'::jsonb, 'lights: 켜기');
select is(public.toggle_lights((select v->>'room_code' from r where k = 'room'), false),
  '{"changed": false, "lights_on": true}'::jsonb, 'lights: 1초 안 재요청 무시');

-- 비참여자 거부
select pg_temp.as_user('a0000000-0000-0000-0000-000000000003');
select throws_ok(format('select public.place_ornament(%L, %L, 0.5, 0.5, null)', (select v->>'room_code' from r where k = 'room'), 'ball'),
  'P0001', 'ERR-AUTH-002', 'place: 비참여자 거부');

-- Realtime 브로드캐스트(PRD-API명세 Realtime 표): 장식·조명·참여자 변경이 방 채널로 나간다
reset role;
select results_eq(
  $$select distinct event from realtime.messages
    where topic = 'room:' || (select p.room_id::text from public.participants p limit 1) order by event$$,
  $$values ('lights'), ('ornament_delete'), ('ornament_upsert'), ('participant_joined')$$,
  'Realtime: 방 채널에 4종 이벤트');
select is((select count(*)::int from realtime.messages where private is not true), 0, 'Realtime: 모두 비공개 채널');

select * from finish();
rollback;
