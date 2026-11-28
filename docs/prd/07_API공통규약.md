---
doc_id: PRD-API공통규약
title: API공통규약
version: 1.0.0
status: Draft
owner: jongyeon
last_updated: 2026-11-26
tier: Scale
---
<!-- 출처: MVP-001 v1.0.1(Approved). 승계 시점부터 이 문서가 SSOT(spec-common §0 세대 간 규칙) -->

# API공통규약

> spec-common 템플릿의 `/api/v1`·401/403 규약은 커스텀 서버 API를 전제한다. 이 프로젝트는 ADR-002(DB 중심, 커스텀 API 없음)에 따라 아래 대응 규약을 쓴다.

## 경로·버저닝
- Supabase 고정 접두사 3종만 사용: `/auth/v1`(익명 로그인), `/rest/v1/{table}`(Data API), `/rest/v1/rpc/{fn}`(RPC). 클라이언트는 supabase-js로만 호출(직접 fetch 금지).
- 버저닝: DB 스키마 변경은 `PRD-마이그레이션`의 expand→migrate→contract로 하위 호환을 유지한다. 별도 URL 버전 없음.
- Realtime 채널 토픽: `room:{slug}`(private).

## 인증
- 방식: Supabase 익명 세션 JWT(`authenticated` 역할, `is_anonymous=true`). 수명주기(만료·갱신·저장 위치)는 `PRD-보안및프라이버시`가 SSOT.
- 키: 클라이언트는 publishable 키만. secret/service role 키는 앱 코드·번들에 두지 않는다.

## 인증·인가 실패 규약 (HTTP 401/403 대신)
| 상황 | Supabase 관측 결과 | 클라이언트 판정 | ERR |
| ---- | ---- | ---- | ---- |
| 세션 없음(`anon`)으로 보호 테이블 조회 | 빈 배열(anon 정책 없음) 또는 권한 오류 | 세션 없음 → SCR-002로 이동 | ERR-AUTH-001 |
| 세션 있으나 비참여 방 조회 | `tree_rooms` 빈 배열 | 비참여 → SCR-002로 이동 | ERR-AUTH-002 |
| 타인 장식 PATCH/DELETE | 오류 없이 **0행 반영**(`Prefer: return=representation` 응답 배열 길이 0) | 거부로 처리, 낙관적 반영 롤백 | ERR-ORN-002 |
| 타인 participant로 장식 INSERT | RLS 위반 오류(SQLSTATE 42501) | 거부 | ERR-ORN-003 |
| 비참여자 private 채널 구독 | 구독 상태 `CHANNEL_ERROR` | 비참여 처리 | ERR-AUTH-002 |

**필수:** 모든 PATCH/DELETE는 `return=representation`(supabase-js `.select()`)으로 영향 행을 받아 0행 여부를 확인한다. 0행을 성공으로 처리하면 버그다(`PRD-테스트전략_QA`).

## 에러 응답 포맷
- RPC·트리거는 비즈니스 규칙 위반 시 `raise exception using message = 'ERR-XXX-NNN', errcode = 'P0001'`로 던진다. 클라이언트는 **HTTP 상태가 아니라 `error.message`의 ERR-ID로 분기**한다(PostgREST 매핑상 P0001은 HTTP 400 — 상태 코드는 참고용, 분기 기준은 아님. `PRD-에러코드_카탈로그`).
- 제약 위반은 SQLSTATE로 매핑: 23505(unique) → 닉네임 중복 `ERR-JOIN-002`, 23514(check) → 해당 필드 ERR(카탈로그의 "발생 조건").
- ERR-ID에 없는 오류·5xx·타임아웃은 `ERR-SYS-001`. 화면에 SQL·스택·내부 메시지를 노출하지 않는다.
- security definer 함수는 반드시 `set search_path = ''` 후 스키마를 명시한다(Supabase Database Functions 문서 권고).

## 페이징
해당 없음 — 방당 참여자 ≤ 5, 장식 ≤ 50이라 상태는 한 번에 조회.

## 멱등성
- `create_room`: 비멱등(호출마다 새 방). 클라이언트는 요청 중 버튼 비활성화로 중복 방지.
- `join_room`: 멱등 — 같은 `user_id`가 다시 호출하면 기존 참여 행 반환(`BR-001` 재입장).
- `set_lights`: 멱등(같은 값 재설정 허용, 쿨다운 적용).
- 장식 INSERT: 비멱등. 클라이언트가 `id`(uuid v4)를 생성해 보내 재시도 시 23505면 이미 생성된 것으로 간주.

## Rate limit
| 대상 | 기준 | 한도 | 초과 시 |
| ---- | ---- | ---- | ---- |
| 익명 로그인 | IP | 시간당 30회(Supabase Auth 설정, RISK-008 조건 시 100) | Auth 429 → `ERR-RATE-001` |
| 방 생성 `create_room` | 사용자 | 시간당 20개 | `ERR-RATE-001` |
| 장식 생성 | 참여자 | 분당 20개 | `ERR-RATE-001` |
| 이벤트 기록 | 사용자 | 분당 50개(anon은 제외 — RISK-007) | `ERR-RATE-001`(클라이언트는 무시) |
| 조명 | 참여자 | 2초 쿨다운 | `ERR-LIGHT-001` |

## 타임아웃·재시도
- DB 요청 10초 클라이언트 타임아웃 → `ERR-SYS-001`. 자동 재시도 없음(사용자 액션으로 재시도) — 예외: 이벤트 기록은 실패 무시.
- Realtime 재연결: 지수 백오프 최대 30초(`PRD-써드파티통합`).
