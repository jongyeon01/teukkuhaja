---
doc_id: PRD-API공통규약
spec_version: "2.4"
title: "API 공통 규약"
version: 1.0.0
status: Approved
owner: "Soma"
last_updated: "2026-12-08"
---

# API 공통 규약

별도 API 서버를 두지 않는다(ADR-002). 클라이언트는 `supabase-js`로 Supabase에 직접 접근하며, 이 제품의 API 계약은 **Postgres RPC 함수 + RLS가 적용된 테이블 읽기 + Realtime 채널**이다. 경로는 Supabase 고정 접두어를 쓴다.

## 경로·버저닝

| 표면 | 경로 | 용도 |
| --- | --- | --- |
| RPC | `POST /rest/v1/rpc/{함수명}` (`supabase.rpc`) | 모든 쓰기와 게이트 조회 |
| 테이블 읽기 | `GET /rest/v1/{테이블}` (`supabase.from().select()`) | 참여자 전용 읽기(RLS) |
| 인증 | `/auth/v1/*` (`supabase.auth.signInAnonymously`) | 익명 세션 |
| Realtime | 비공개 채널 `room:{rooms.id}` | 변경 전달·Presence·커서 |

버전 경로는 두지 않는다. 시즌 한정 단일 클라이언트라 호환 기간이 필요 없고, 계약 변경은 클라이언트와 함께 배포한다.

## 인증

- 익명 인증(Supabase Auth Anonymous Sign-Ins). 세션 수명주기는 PRD-보안및프라이버시가 원본이다.
- 익명 세션 생성 시 Turnstile 토큰 필수(BR-012). 세션이 없는 상태로 호출 가능한 RPC는 `get_room_gate`뿐이다.
- 모든 RPC는 `SECURITY DEFINER` + `SET search_path = ''`로 정의하고, 함수 안에서 `auth.uid()`의 참여자 자격을 직접 검사한다.

## 인증·인가 실패 규약

HTTP 상태코드가 아니라 **관찰 가능한 결과**로 판정한다(BaaS 직접 접근 구조).

| 상황 | 관찰 결과 |
| --- | --- |
| 비참여자의 테이블 읽기 | 오류 없이 0행 |
| 비참여자·세션 해제된 사용자의 RPC 호출 | 오류 `ERR-AUTH-002`, 데이터 변화 없음 |
| 본인 소유가 아닌 장식 조작 | 오류 `ERR-TREE-001`, 데이터 변화 없음 |
| Realtime 비공개 채널 구독 | 비참여자는 구독 거부(채널 오류) |

## 에러 응답 포맷

- RPC는 `RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'ERR-XXX-NNN'`으로 실패한다. PostgREST 응답 본문의 `message`가 ERR-ID다.
- 클라이언트는 `message`가 PRD-에러코드_카탈로그의 ERR-ID이면 대응 CPY를 표시하고, 아니면 `ERR-SYS-001`로 처리한다.
- 네트워크 실패(요청 자체 실패)는 클라이언트가 `ERR-NET-001`로 처리한다.
- 내부 정보(SQL, 스택, 다른 참여자 정보)를 `message`·`details`에 담지 않는다.

## 타임아웃·재시도·멱등성

- 쓰기 RPC는 자동 재시도하지 않는다(중복 장식 방지). 사용자가 다시 시도한다.
- 읽기·재조회는 재연결 시 1회 자동 수행한다(REQ-TREE-005).
- 멱등 처리: `join_room`(기존 참여자면 기존 반환), `mark_co_presence`·`record_result_action`(최초 1회만 기록), `toggle_lights`(목표 상태 지정 방식).

## Rate limit

수치는 BR-012 표가 원본이다. 초과 시 `ERR-RATE-001`을 반환하고 데이터는 바꾸지 않는다. 기준은 익명 사용자 ID이며 IP를 저장하지 않는다.

## 페이징

해당 없음 — 방당 장식 최대 100개, 참여자 최대 5명이라 전체 조회한다.
