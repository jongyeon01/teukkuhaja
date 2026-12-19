-- 시즌 종료 일괄 삭제 예약(REQ-PURGE-001, BR-010, PRD-관측성_운영 런북 1단계). 사용자 결정 2026-12-19(A안: 자동).
-- 설치 방법은 Supabase Cron 문서(supabase.com/docs/guides/cron/install)를 따른다.
create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;

-- pg_cron 시각은 GMT다. '0 15 31 1 *' = 매년 1월 31일 15:00 UTC = 2월 1일 00:00 KST.
-- cron 표기는 해마다 반복되므로, 실행 내용 안에서 시즌 종료 시각부터 하루 안일 때만 지운다.
-- 그래서 2028년 이후에 다시 돌거나 다른 시점에 수동으로 실행해도 아무것도 지우지 않는다.
-- 기준 시각은 RPC와 같은 private.season_end_at()을 쓴다(테스트가 바꿔 끼울 수 있다).
select cron.schedule(
  'purge-season',
  '0 15 31 1 *',
  $$select public.purge_season() where now() >= private.season_end_at() and now() < private.season_end_at() + interval '1 day'$$
);
