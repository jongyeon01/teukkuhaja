-- 입장 RPC(PRD-API명세): 글자 수·금칙어 판정, get_room_gate, create_room, join_room,
-- claim_reentry, 재입장 토큰, 빈도 제한, 시즌 종료, 실행 권한.
begin;
select plan(48);

create function pg_temp.as_user(p_id text) returns void language sql as $$
  select set_config('request.jwt.claims',
    case when p_id is null then '' else json_build_object('sub', p_id, 'role', 'authenticated')::text end, true);
$$;

insert into public.banned_terms (term, kind) values ('시발', 'ban'), ('시발점', 'allow') on conflict do nothing;
insert into auth.users (id, is_anonymous)
select ('a0000000-0000-0000-0000-00000000000' || n)::uuid, true from generate_series(1, 9) n;
create temp table r (k text primary key, v jsonb);
grant all on r to authenticated;

-- 보이는 글자 수: Intl.Segmenter 기준값(같은 입력을 Node로 측정)과 일치해야 한다
select results_eq(
  $$select private.grapheme_length(s) from unnest(array['민지','👨‍👩‍👧','👩🏽‍💻','1️⃣','🇰🇷','❤️','é',
    '가나다라마바사아자차','가나다라마바사아자차카','😀😀😀😀😀😀😀😀😀😀']) with ordinality t(s, i) order by i$$,
  $$values (2),(1),(1),(1),(1),(1),(1),(10),(11),(10)$$,
  'grapheme_length = Intl.Segmenter');

-- 금칙어 판정(BR-007 판정 방식): 우회 표기 차단, 예외어 구간은 허용
select results_eq(
  $$select private.is_banned(s) from unnest(array['시 발','시.발!','시발점','시발점에서 시발','메리 크리스마스']) with ordinality t(s, i) order by i$$,
  $$values (true),(true),(false),(true),(false)$$,
  '금칙어: 우회 표기·예외어·정상 문장');

select is(private.grapheme_length(private.trim_text(E'\u200B나\u3164무\u200C')), 2, '보이지 않는 문자는 글자 수에서 제외');
select is(private.grapheme_length(private.trim_text('👨‍👩‍👧')), 1, 'ZWJ 이모지는 1자 유지');

-- 실행 권한(PRD-API명세 EXECUTE)
select ok(has_function_privilege('anon', 'public.get_room_gate(text)', 'execute'), 'anon: get_room_gate 실행 가능');
select ok(not has_function_privilege('anon', 'public.create_room(text, boolean)', 'execute'), 'anon: create_room 실행 불가');
select ok(not has_function_privilege('authenticated', 'public.purge_season()', 'execute'), 'authenticated: purge_season 실행 불가');
select ok(not has_function_privilege('anon', 'private.is_banned(text)', 'execute'), 'anon: private 판정 함수 실행 불가');

set local role authenticated;

select pg_temp.as_user(null);
select throws_ok($$select public.create_room('민지', true)$$, 'P0001', 'ERR-AUTH-002', '세션 없음 거부');

select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
select throws_ok($$select public.create_room('민지', false)$$, 'P0001', 'ERR-JOIN-004', '연령 미확인 거부 (TC-ENTRY-002-03)');
select throws_ok($$select public.create_room('   ', true)$$, 'P0001', 'ERR-JOIN-001', '공백만 닉네임 거부');
select throws_ok($$select public.create_room('가나다라마바사아자차카', true)$$, 'P0001', 'ERR-JOIN-001', '11자 닉네임 거부 (TC-ENTRY-001-02)');
-- 보이지 않는 문자(BR-005 "보이는 글자"): 제로폭·한글 채움·방향 제어·단독 ZWJ만으로는 닉네임이 될 수 없다
select throws_ok($$select public.create_room(E'\u3164\u3164', true)$$, 'P0001', 'ERR-JOIN-001', '한글 채움 문자만 거부');
select throws_ok($$select public.create_room(E'\u200B \u2060\uFEFF', true)$$, 'P0001', 'ERR-JOIN-001', '제로폭 문자만 거부');
select throws_ok($$select public.create_room(E'\u202E\u200D\uFE0F', true)$$, 'P0001', 'ERR-JOIN-001', '방향 제어·ZWJ·변형 선택자만 거부');
select throws_ok($$select public.create_room(E'시\u3164발', true)$$, 'P0001', 'ERR-JOIN-003', '한글 채움 끼운 금칙어 거부');
select throws_ok($$select public.create_room('시 발이', true)$$, 'P0001', 'ERR-JOIN-003', '금칙어 닉네임 거부 (TC-ENTRY-001-04)');
insert into r select 'room', public.create_room(' 민지 ', true);
select ok((select v->>'room_code' ~ '^[1-9A-HJ-NP-Za-km-z]{12}$' from r where k = 'room'), 'create_room: 12자 base58 코드');
select ok((select v->>'reentry_token' ~ '^[A-Za-z0-9_-]{22}$' from r where k = 'room'), 'create_room: 128비트 base64url 토큰');

-- 비참여자의 입구 조회
select pg_temp.as_user('a0000000-0000-0000-0000-000000000002');
select is(public.get_room_gate((select v->>'room_code' from r where k = 'room')),
  '{"status": "open", "is_member": false, "remaining_seats": 4}'::jsonb, 'gate: 열림, 남은 자리 4');
select is(public.get_room_gate('zzzzzzzzzzzz'),
  '{"status": "not_found", "is_member": false, "remaining_seats": null}'::jsonb, 'gate: 없는 방');
select throws_ok($$select public.join_room('zzzzzzzzzzzz', '둘', true)$$, 'P0001', 'ERR-ROOM-001', 'join: 없는 방');
select throws_ok(format('select public.join_room(%L, %L, true)', (select v->>'room_code' from r where k = 'room'), '민 지'),
  'P0001', 'ERR-JOIN-002', 'join: 정규화 닉네임 중복 (TC-ENTRY-001-03)');
select throws_ok(format('select public.join_room(%L, %L, true)', (select v->>'room_code' from r where k = 'room'), E'민\u3164지\u200B'),
  'P0001', 'ERR-JOIN-002', 'join: 보이지 않는 문자를 끼운 중복 닉네임');

insert into r select 'p2', public.join_room((select v->>'room_code' from r where k = 'room'), '둘', true);
select is((select v->>'already_member' from r where k = 'p2'), 'false', 'join: 신규 참여');
select isnt((select v->>'reentry_token' from r where k = 'p2'), null, 'join: 신규면 토큰 반환');
select is(public.join_room((select v->>'room_code' from r where k = 'room'), '다른이름', false)->>'participant_id',
  (select v->>'participant_id' from r where k = 'p2'), 'join: 기존 참여자는 입력 무시·같은 참여자 (BR-002)');
-- 트리 화면(SCR-003)이 자기 participant_id를 얻는 방법이 이 호출이다: 기존 참여자 분기가 연령·빈도 검사보다 앞서야 한다
select is(public.join_room((select v->>'room_code' from r where k = 'room'), '', false)->>'participant_id',
  (select v->>'participant_id' from r where k = 'p2'), 'join: 기존 참여자는 빈 닉네임·연령 미확인이어도 participant_id 반환');
select is(public.get_room_gate((select v->>'room_code' from r where k = 'room'))->>'is_member', 'true', 'gate: 참여자면 is_member');

-- 정원 5명(BR-001)
select pg_temp.as_user('a0000000-0000-0000-0000-000000000003');
select lives_ok(format('select public.join_room(%L, %L, true)', (select v->>'room_code' from r where k = 'room'), '셋'), '3번째');
select pg_temp.as_user('a0000000-0000-0000-0000-000000000004');
select lives_ok(format('select public.join_room(%L, %L, true)', (select v->>'room_code' from r where k = 'room'), '넷'), '4번째');
select pg_temp.as_user('a0000000-0000-0000-0000-000000000005');
select lives_ok(format('select public.join_room(%L, %L, true)', (select v->>'room_code' from r where k = 'room'), '다섯'), '5번째');
select pg_temp.as_user('a0000000-0000-0000-0000-000000000006');
select throws_ok(format('select public.join_room(%L, %L, true)', (select v->>'room_code' from r where k = 'room'), '여섯'),
  'P0001', 'ERR-ROOM-002', '6번째 거부 (BR-001)');
select is(public.get_room_gate((select v->>'room_code' from r where k = 'room')),
  '{"status": "full", "is_member": false, "remaining_seats": null}'::jsonb, 'gate: 마감');

-- 재입장 링크(BR-002, BR-016)
select is(public.claim_reentry((select v->>'room_code' from r where k = 'room'), (select v->>'reentry_token' from r where k = 'room'))->>'participant_id',
  (select v->>'participant_id' from r where k = 'room'), 'claim: 다른 브라우저가 같은 참여자로 연결');
select is(public.claim_reentry((select v->>'room_code' from r where k = 'room'), (select v->>'reentry_token' from r where k = 'room'))->>'participant_id',
  (select v->>'participant_id' from r where k = 'room'), 'claim: 같은 사용자 재호출은 멱등');
select pg_temp.as_user('a0000000-0000-0000-0000-000000000007');
select throws_ok(format('select public.claim_reentry(%L, %L)', (select v->>'room_code' from r where k = 'room'), 'wrong-token'),
  'P0001', 'ERR-REENTRY-001', 'claim: 틀린 토큰');
select pg_temp.as_user('a0000000-0000-0000-0000-000000000002');
select throws_ok(format('select public.claim_reentry(%L, %L)', (select v->>'room_code' from r where k = 'room'), (select v->>'reentry_token' from r where k = 'room')),
  'P0001', 'ERR-JOIN-005', 'claim: 이미 다른 참여자인 브라우저');

select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
select is(public.get_my_reentry_token((select v->>'room_code' from r where k = 'room'))->>'reentry_token',
  (select v->>'reentry_token' from r where k = 'room'), '본인 토큰 조회');
insert into r select 'regen', public.regenerate_reentry_token((select v->>'room_code' from r where k = 'room'));
select isnt((select v->>'reentry_token' from r where k = 'regen'), (select v->>'reentry_token' from r where k = 'room'), '재발급: 새 토큰');
select pg_temp.as_user('a0000000-0000-0000-0000-000000000006');
select throws_ok(format('select public.get_my_reentry_token(%L)', (select v->>'room_code' from r where k = 'room')),
  'P0001', 'ERR-AUTH-002', '재발급: 다른 기기 세션 해제 (BR-016)');
select throws_ok(format('select public.claim_reentry(%L, %L)', (select v->>'room_code' from r where k = 'room'), (select v->>'reentry_token' from r where k = 'room')),
  'P0001', 'ERR-REENTRY-001', '재발급: 이전 토큰 무효');

-- 빈도 제한: create_room 사용자당 1시간 5회(BR-012)
select pg_temp.as_user('a0000000-0000-0000-0000-000000000008');
select lives_ok($$select public.create_room('방장' || n, true) from generate_series(1, 5) n$$, 'create_room 5회 허용');
select throws_ok($$select public.create_room('여섯번째', true)$$, 'P0001', 'ERR-RATE-001', 'create_room 6회째 거부');

-- 시즌 종료(BR-010): 종료 시각을 과거로 바꿔 검증(트랜잭션 롤백으로 원복)
reset role;
create or replace function private.season_end_at() returns timestamptz language sql immutable as $$ select now() - interval '1 second' $$;
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-000000000009');
select throws_ok($$select public.create_room('늦은이', true)$$, 'P0001', 'ERR-ROOM-003', '시즌 종료 후 방 생성 거부');
select is(public.get_room_gate((select v->>'room_code' from r where k = 'room'))->>'status', 'season_ended', 'gate: 시즌 종료');

-- 참여자 수가 실제로 5명인지(재입장은 정원 불변)
reset role;
select is((select count(*)::int from public.participants p join public.rooms rm on rm.id = p.room_id
           where rm.code = (select v->>'room_code' from r where k = 'room')), 5, '재입장 후에도 참여자 5명');
select is((select sum(count)::int from public.rate_limit_counters
           where user_id = 'a0000000-0000-0000-0000-000000000002' and action = 'join'), 1, '기존 참여자 join 재호출은 빈도 카운터를 쓰지 않는다');

select * from finish();
rollback;
