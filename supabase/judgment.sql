-- 가설 판정 집계(PRD-목표및성공지표 "판정 정의", PLAN §4). 2027-01-01 ~ 01-31에 service_role(SQL 편집기)로 1회 실행하고
-- 결과 행(집계값)만 docs/history.md에 옮긴다. 방 ID·닉네임·응답 원본은 기록하지 않는다.
-- T_cut 이전 기록만 쓰므로 실행 날짜와 무관하게 같은 결과가 나온다. 마이그레이션이 아니다(스키마를 바꾸지 않음).
with
c as (select timestamptz '2027-01-01 00:00:00+09' as t_cut, (select launched_at from public.app_settings) as t_launch),
-- R: T_launch ≤ 생성 < T_cut 이고 T_cut 이전 참여자가 2명 이상인 방
r as (
  select rm.id, rm.created_at, rm.co_presence_at
  from public.rooms rm, c
  where c.t_launch is not null and rm.created_at >= c.t_launch and rm.created_at < c.t_cut
    and (select count(*) from public.participants p where p.room_id = rm.id and p.created_at < c.t_cut) >= 2
),
s5 as (select * from r order by created_at, id limit 5),
-- H-02(가): 동시 접속 도달 + T_cut 이전 참여자 전원이 장식 1개 이상
s5_ok as (
  select s.id from s5 s, c
  where s.co_presence_at < c.t_cut
    and not exists (
      select 1 from public.participants p
      where p.room_id = s.id and p.created_at < c.t_cut
        and (p.first_ornament_at is null or p.first_ornament_at >= c.t_cut))
),
-- H-03: 이미지 저장 또는 결과물 공유가 T_cut 이전에 1행 이상
s5_result as (
  select distinct s.id from s5 s join public.result_actions a on a.room_id = s.id, c where a.created_at < c.t_cut
),
r_co as (select r.id from r, c where r.co_presence_at < c.t_cut),
-- 설문은 submit_survey가 기간 밖 접수를 거부하므로(BR-013) 저장된 응답은 모두 기간 안이다
resp_r as (select q.* from public.survey_responses q where q.room_id in (select id from r)),
resp_co as (select q.* from public.survey_responses q where q.room_id in (select id from r_co)),
agg as (
  select
    (select count(*) from r) as r_rooms,
    (select count(*) from s5) as s5_rooms,
    (select count(*) from s5_ok) as h02a_ok_rooms,
    (select count(*) from s5_result) as h03_ok_rooms,
    (select count(*) from r_co) as r_co_rooms,
    (select count(*) from resp_co) as h01_responses,
    (select round(100.0 * count(*) filter (where q1 >= 4) / nullif(count(*), 0), 1) from resp_co) as h01_q1_pos_pct,
    (select round(100.0 * count(*) filter (where q3 >= 4) / nullif(count(*), 0), 1) from resp_co) as h01_q3_pos_pct,
    (select count(*) from resp_r) as h02b_responses,
    (select round(100.0 * count(*) filter (where q4 >= 4) / nullif(count(*), 0), 1) from resp_r) as h02b_q4_pos_pct
)
select
  agg.*,
  -- 보류 규칙(PRD 03): |R| < 5 → H-02·H-03 보류, R_co 응답 0 → H-01 보류, R 응답 0 → H-02 보류
  case when h01_responses = 0 then '보류(표본 부족)'
       when h01_q1_pos_pct > 50 and h01_q3_pos_pct >= 50 then '성공' else '실패' end as h01,
  case when r_rooms < 5 or h02b_responses = 0 then '보류(표본 부족)'
       when h02a_ok_rooms >= 3 and h02b_q4_pos_pct >= 50 then '성공' else '실패' end as h02,
  case when r_rooms < 5 then '보류(표본 부족)'
       when h03_ok_rooms >= 3 then '성공' else '실패' end as h03
from agg;
