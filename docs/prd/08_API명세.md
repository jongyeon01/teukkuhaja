---
doc_id: PRD-API명세
title: API명세
version: 1.0.0
status: Draft
owner: jongyeon
last_updated: 2026-11-26
tier: Scale
---
<!-- 출처: MVP-001 v1.0.1(Approved). 승계 시점부터 이 문서가 SSOT(spec-common §0 세대 간 규칙) -->

# API명세

전제: `PRD-API공통규약`(경로 규약·인가 실패 규약·에러 포맷·rate limit). 인증 "필요" = 익명 세션 JWT.

| Method | Endpoint (supabase-js 호출) | 인증 | 요청 필드(전체) | 응답 필드(전체) | 에러(ERR-ID) | 멱등성 |
| ---- | ---- | ---- | ---- | ---- | ---- | ---- |
| POST | `/auth/v1/signup` (`auth.signInAnonymously({ options: { captchaToken } })`) | 불필요 | `captchaToken: string`(Turnstile, 5분·1회용) | `session { access_token, refresh_token, expires_at, user { id, is_anonymous } }` | ERR-AUTH-003, ERR-RATE-001, ERR-SYS-001 | N — 세션이 없을 때만 호출 |
| POST | `/rest/v1/rpc/create_room` (`rpc('create_room')`) | 필요 | 없음 | `{ slug: string(8) }` | ERR-RATE-001, ERR-AUTH-001, ERR-SYS-001 | N |
| POST | `/rest/v1/rpc/get_room_summary` (`rpc('get_room_summary', { p_slug })`) | 불필요 | `p_slug: string`(정규화 전 입력 허용) | `{ slug, participant_count: int, capacity: 5, is_full: bool, is_member: bool }` — 방 없으면 오류 | ERR-ROOM-002, ERR-SYS-001 | Y(조회) |
| POST | `/rest/v1/rpc/join_room` (`rpc('join_room', { p_slug, p_nickname, p_age_confirmed })`) | 필요 | `p_slug: string`, `p_nickname: string`, `p_age_confirmed: bool` | `{ participant_id: uuid, room_id: uuid, nickname, participant_index, rejoined: bool }` | ERR-ROOM-001, ERR-ROOM-002, ERR-JOIN-001, ERR-JOIN-002, ERR-JOIN-003, ERR-JOIN-004, ERR-MOD-001, ERR-AUTH-001, ERR-SYS-001 | Y(재입장 시 기존 행) |
| GET | `/rest/v1/tree_rooms?slug=eq.{slug}&select=id,slug,lights_on,participants(id,user_id,nickname,participant_index),ornaments(id,participant_id,ornament_type,position_x,position_y,message,created_at,updated_at)` | 필요 | `slug` | 위 select 필드. 비참여·세션 없음이면 빈 배열 | ERR-AUTH-001, ERR-AUTH-002, ERR-SYS-001 | Y |
| POST | `/rest/v1/ornaments` (`from('ornaments').insert(...).select()`) | 필요 | `id: uuid`(클라이언트 생성), `room_id: uuid`, `participant_id: uuid`(본인), `ornament_type: enum`, `position_x: number`, `position_y: number`, `message: string\|null` | 생성된 ornaments 행 전체 | ERR-ORN-001, ERR-ORN-003, ERR-ORN-004, ERR-MOD-001, ERR-RATE-001, ERR-SYS-001 | 23505 → 이미 생성으로 간주 |
| PATCH | `/rest/v1/ornaments?id=eq.{id}` (`update(...).eq('id', id).select()`) | 필요 | `position_x?`, `position_y?`, `message?` | 수정된 행 배열(길이 0 = 0행 반영) | ERR-ORN-002(0행), ERR-ORN-001, ERR-ORN-003, ERR-MOD-001, ERR-SYS-001 | Y |
| DELETE | `/rest/v1/ornaments?id=eq.{id}` (`delete().eq('id', id).select()`) | 필요 | `id` | 삭제된 행 배열(길이 0 = 0행 반영) | ERR-ORN-002(0행), ERR-SYS-001 | Y |
| POST | `/rest/v1/rpc/set_lights` (`rpc('set_lights', { p_slug, p_on })`) | 필요 | `p_slug: string`, `p_on: bool` | `{ lights_on: bool }` | ERR-LIGHT-001, ERR-AUTH-002, ERR-SYS-001 | Y |
| POST | `/rest/v1/events` (`from('events').insert(...)`, 응답 본문 없음) | 불필요(`page_viewed`) / 필요(그 외) | `name: string`(화이트리스트), `room_id?: uuid`, `user_id?: uuid`(세션 있으면 본인 id 필수), `props: object` | 없음(`return=minimal`) | ERR-RATE-001 — **클라이언트는 실패를 무시** | N |

## RPC 동작 상세
- `create_room()`: security definer. `auth.uid()` 필수 → 1시간 내 본인 생성 수 ≥ 20이면 `ERR-RATE-001`. 31자 집합에서 8자 랜덤 생성(충돌 시 최대 5회 재시도), `created_by_returning = exists(participants where user_id = auth.uid())`. 성공 시 `events`에 `room_created` 기록.
- `get_room_summary(p_slug)`: security definer, anon 허용. 정규화(하이픈·공백 제거, 대문자화) 후 형식 불일치·미존재면 `ERR-ROOM-002`. `is_member`는 `auth.uid()`가 있을 때만 계산. 참여자 닉네임·장식은 반환하지 않는다.
- `join_room(p_slug, p_nickname, p_age_confirmed)`: security definer. 순서 고정 — ① 세션 확인(`ERR-AUTH-001`) ② 방 조회(`ERR-ROOM-002`) ③ 방 행 `FOR UPDATE` ④ 이미 참여면 기존 행 반환(`rejoined=true`, 이후 검사 생략) ⑤ `p_age_confirmed`가 true 아니면 `ERR-JOIN-004` ⑥ 닉네임 trim·NFC → 길이(`ERR-JOIN-001`) → 허용 문자(`ERR-JOIN-003`) → 금칙어(`ERR-MOD-001`) → 중복(`ERR-JOIN-002`) ⑦ 정원(`ERR-ROOM-001`) ⑧ insert + `participant_joined` 기록. 거부 시 `join_rejected` 기록 후 예외.
- `set_lights(p_slug, p_on)`: security definer. 참여자 아니면 `ERR-AUTH-002`. 본인 `lights_toggled_at`이 2초 이내면 `ERR-LIGHT-001`. `tree_rooms.lights_on = p_on`, `lights_toggled_at = now()`, `lights_toggled` 기록.

## Realtime (HTTP API 아님)
| 채널 | 종류 | 송신자 | 페이로드 | 수신 처리 |
| ---- | ---- | ---- | ---- | ---- |
| `room:{slug}` (private) | Presence | 참여자 클라이언트 | `{ participant_id, nickname }` | 접속자 목록, `co_presence_started` 판정 |
| `room:{slug}` | Broadcast `cursor` | 참여자 클라이언트 | `{ participant_id, x, y }`(0~1), 2Hz·움직일 때만 | 원격 커서 보간 표시. 킬스위치 시 송수신 중단 |
| `room:{slug}` | Broadcast `INSERT`/`UPDATE`/`DELETE`(`realtime.broadcast_changes`) | DB 트리거만 | 변경된 `ornaments`/`tree_rooms` 행(`new`/`old`) | 그대로 상태에 반영 |

재연결·탭 복귀 시에는 상태 전체를 `GET /rest/v1/tree_rooms…`로 다시 조회한다(RISK-011).

## 화면 ↔ API 매핑
| 화면 | 사용 API |
| ---- | ---- |
| SCR-001 | `/auth/v1/signup`, `rpc/create_room`, `rpc/get_room_summary`(코드로 입장 사전 확인), `events` |
| SCR-002 | `rpc/get_room_summary`, `/auth/v1/signup`, `rpc/join_room`, `events` |
| SCR-003 | `GET tree_rooms`, `ornaments` POST·PATCH·DELETE, `rpc/set_lights`, Realtime, `events` |
| SCR-004 | `GET tree_rooms`, `events` |
| SCR-005 | `events`(page_viewed) |
| 공통 가드(MOBILE) | `events`(page_viewed) |
