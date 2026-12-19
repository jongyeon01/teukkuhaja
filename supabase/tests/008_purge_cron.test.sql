-- 시즌 종료 일괄 삭제 예약 작업(REQ-PURGE-001, TC-PURGE-001-02 보조). 예약 시각·대상과, 실행 내용이 기간 안에서만 지우는지 본다.
begin;
select plan(6);

select is((select count(*)::int from cron.job where jobname = 'purge-season'), 1, '예약 작업 1개');
select is((select schedule from cron.job where jobname = 'purge-season'), '0 15 31 1 *', '1월 31일 15:00 UTC(= 2월 1일 00:00 KST)');
select is(current_setting('cron.timezone'), 'GMT', 'cron 시각 기준은 GMT');

insert into auth.users (id, is_anonymous) values ('c0000000-0000-0000-0000-000000000001', true);
insert into public.rooms (code) values ('PurgeCron123');

-- 기간 밖(지금은 시즌 종료 전): 실행해도 지우지 않는다
do $$ begin execute (select command from cron.job where jobname = 'purge-season'); end $$;
select is((select count(*)::int from public.rooms where code = 'PurgeCron123'), 1, '시즌 종료 전 실행은 지우지 않음');

-- 기간 안(시즌 종료 시각을 1분 전으로 바꿈): 방과 익명 사용자를 지운다
create or replace function private.season_end_at() returns timestamptz language sql immutable as $$ select now() - interval '1 minute' $$;
do $$ begin execute (select command from cron.job where jobname = 'purge-season'); end $$;
select is((select count(*)::int from public.rooms), 0, '시즌 종료 직후 실행은 방을 모두 지움');
select is((select count(*)::int from auth.users where is_anonymous), 0, '익명 사용자도 지움');

select * from finish();
rollback;
