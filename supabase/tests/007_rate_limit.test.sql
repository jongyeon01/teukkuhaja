-- 장식 쓰기 빈도 제한(REQ-ABUSE-001, BR-012): 사용자별 1분 60회. 놓기·옮기기·지우기가 한 카운터를 쓴다.
-- 보유 상한(20개, BR-015) 때문에 놓기만 61번 할 수 없어 놓기 1회 + 옮기기로 센다.
begin;
select plan(6);

create function pg_temp.as_user(p_id text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated')::text, true);
$$;

insert into auth.users (id, is_anonymous)
select ('b0000000-0000-0000-0000-00000000000' || n)::uuid, true from generate_series(1, 2) n;
create temp table r (k text primary key, v jsonb);
grant all on r to authenticated;

set local role authenticated;
select pg_temp.as_user('b0000000-0000-0000-0000-000000000001');
insert into r select 'room', public.create_room('에이', true);
insert into r select 'o', to_jsonb(public.place_ornament((select v->>'room_code' from r where k = 'room'), 'ball', 0.5, 0.5, null));
select pg_temp.as_user('b0000000-0000-0000-0000-000000000002');
insert into r select 'p2', public.join_room((select v->>'room_code' from r where k = 'room'), '비', true);

-- TC-ABUSE-001-01: 60번째까지 성공, 61번째 ERR-RATE-001, 카운터는 60에 머문다
select pg_temp.as_user('b0000000-0000-0000-0000-000000000001');
select lives_ok(format('select public.update_ornament(%L, 0.4, 0.4, null) from generate_series(1, 59)', (select v->>'id' from r where k = 'o')),
  '놓기 1 + 옮기기 59 = 60회 허용');
select throws_ok(format('select public.update_ornament(%L, 0.3, 0.3, null)', (select v->>'id' from r where k = 'o')),
  'P0001', 'ERR-RATE-001', '61번째 거부 (TC-ABUSE-001-01)');
reset role;
select is((select sum(count)::int from public.rate_limit_counters
  where user_id = 'b0000000-0000-0000-0000-000000000001' and action = 'ornament'), 60, '카운터 60 유지');

-- TC-ABUSE-001-03: 같은 방 다른 사용자는 영향 없음
set local role authenticated;
select pg_temp.as_user('b0000000-0000-0000-0000-000000000002');
select lives_ok(format('select public.place_ornament(%L, %L, 0.6, 0.6, null)', (select v->>'room_code' from r where k = 'room'), 'star'),
  'A 초과 후 B 놓기 성공 (TC-ABUSE-001-03)');

-- TC-ABUSE-001-02: 창이 지나면 다시 허용. 트랜잭션 안의 now()는 고정이라 시계 대신 A의 기록을 이전 창으로 옮긴다
reset role;
update public.rate_limit_counters set window_start = window_start - interval '1 minute'
where user_id = 'b0000000-0000-0000-0000-000000000001';
set local role authenticated;
select pg_temp.as_user('b0000000-0000-0000-0000-000000000001');
select lives_ok(format('select public.update_ornament(%L, 0.3, 0.3, null)', (select v->>'id' from r where k = 'o')),
  '창 경과 후 성공 (TC-ABUSE-001-02)');
reset role;
select is((select count from public.rate_limit_counters
  where user_id = 'b0000000-0000-0000-0000-000000000001' and action = 'ornament'
  order by window_start desc limit 1), 1, '새 창 카운터 1');

select * from finish();
rollback;
