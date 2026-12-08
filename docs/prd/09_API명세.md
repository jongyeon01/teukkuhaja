---
doc_id: PRD-API명세
spec_version: "2.4"
title: "API 명세"
version: 1.0.0
status: Approved
owner: "Soma"
last_updated: "2026-12-08"
---

# API 명세

PRD-API공통규약을 전제로 한다. 모든 RPC는 공통 오류로 `ERR-AUTH-002`(세션·자격 없음), `ERR-SYS-001`을 낼 수 있으며 표에는 함수 고유 오류만 적는다. "참여자"는 `participant_sessions`에 `auth.uid()`가 연결된 해당 방 참여자다.

## RPC

| 함수 | 호출 자격 | 요청 | 응답 | 오류(ERR) | 멱등 |
| --- | --- | --- | --- | --- | --- |
| `get_room_gate` | 누구나(세션 없어도 됨) | `p_code text` | `{ status: 'open'\|'full'\|'not_found'\|'season_ended', remaining_seats int\|null, is_member boolean }` — `remaining_seats`는 open일 때만, `is_member`는 호출자가 참여자면 true | 없음 | Y |
| `create_room` | 익명 세션 | `p_nickname text, p_age_confirmed boolean` | `{ room_code text, participant_id uuid, reentry_token text }` | ERR-ROOM-003, ERR-JOIN-001, ERR-JOIN-003, ERR-JOIN-004, ERR-RATE-001 | N |
| `join_room` | 익명 세션 | `p_code text, p_nickname text, p_age_confirmed boolean` | `{ participant_id uuid, reentry_token text\|null, already_member boolean }` — 기존 참여자면 입력을 무시하고 `already_member=true`, 토큰 null | ERR-ROOM-001, ERR-ROOM-002, ERR-ROOM-003, ERR-JOIN-001 ~ ERR-JOIN-004, ERR-RATE-001 | Y(기존 참여자) |
| `claim_reentry` | 익명 세션 | `p_code text, p_token text` | `{ participant_id uuid }` — 세션 연결 추가, 정원 불변 | ERR-ROOM-001, ERR-ROOM-003, ERR-REENTRY-001, ERR-JOIN-005, ERR-RATE-001 | Y(같은 사용자 재호출) |
| `get_my_reentry_token` | 참여자 | `p_code text` | `{ reentry_token text }` 본인 것만 | 없음 | Y |
| `regenerate_reentry_token` | 참여자 | `p_code text` | `{ reentry_token text }` — 이전 토큰 무효, 호출자 외 세션 삭제(BR-016) | ERR-RATE-001 | N |
| `place_ornament` | 참여자 | `p_code text, p_kind text, p_x real, p_y real, p_message text\|null` | 생성된 `ornaments` 행. 최초면 `participants.first_ornament_at` 기록 | ERR-TREE-002, ERR-TREE-003, ERR-TREE-004, ERR-TREE-006, ERR-RATE-001, ERR-ROOM-003 | N |
| `update_ornament` | 장식 소유 참여자 | `p_ornament_id uuid, p_x real\|null, p_y real\|null, p_message text\|null` — null은 변경 없음, `''`는 메시지 삭제 | 갱신된 행 | ERR-TREE-001, ERR-TREE-002, ERR-TREE-003, ERR-TREE-005, ERR-TREE-006, ERR-RATE-001 | Y |
| `delete_ornament` | 장식 소유 참여자 | `p_ornament_id uuid` | `void` | ERR-TREE-001, ERR-TREE-005, ERR-RATE-001 | Y |
| `toggle_lights` | 참여자 | `p_code text, p_on boolean` | `{ lights_on boolean, changed boolean }` — 1초 이내면 `changed=false`(BR-008) | ERR-RATE-001 | Y |
| `set_hidden` | 참여자 | `p_ornament_id uuid, p_hidden boolean` | `void` — 본인 장식은 무시 | ERR-TREE-005 | Y |
| `mark_co_presence` | 참여자 | `p_code text` | `void` — `rooms.co_presence_at`이 null일 때만 now() 기록 | 없음 | Y |
| `record_result_action` | 참여자 | `p_code text, p_kind text ('image_saved'\|'result_shared')` | `void` — (참여자, 종류) 최초 1회만 기록 | ERR-TREE-006 | Y |
| `submit_survey` | 참여자 | `p_code text, p_q1..p_q4 smallint` | `void` — 응답 1행 + 접수 1행 | ERR-SURVEY-001, ERR-SURVEY-002 | N |
| `purge_season` | `service_role` 전용(예약 작업) | 없음 | `{ deleted_rooms int, deleted_users int }` | 없음 | Y |

`EXECUTE` 권한: `get_room_gate`는 `anon`·`authenticated`, `purge_season`은 `service_role`만, 나머지는 `authenticated`만.

## 테이블 읽기 (RLS, 참여자 전용)

| 테이블 | 노출 컬럼 | 조건 |
| --- | --- | --- |
| `rooms` | id, code, lights_on, created_at | 호출자가 그 방 참여자 |
| `participants` | id, room_id, nickname, created_at | 같은 방 참여자 |
| `ornaments` | 전체 | 같은 방 참여자 |
| `hidden_ornaments` | 전체 | 본인 참여자 행만 |
| `app_settings` | launched_at | 누구나 |

그 밖의 테이블과 컬럼(`nickname_key`, `age_confirmed_at`, `first_ornament_at`, `co_presence_at`, 비밀·설문·판정·카운터 테이블)은 클라이언트 SELECT 권한 없음.

## Realtime (비공개 채널 `room:{rooms.id}`)

채널 구독·송신 권한은 `realtime.messages` RLS로 "그 방 참여자"만 허용한다(BR-003).

| 이벤트 | 방향 | 페이로드 | 발생 |
| --- | --- | --- | --- |
| `ornament_upsert` | DB 트리거 → 구독자 | `ornaments` 행 | place·update |
| `ornament_delete` | DB 트리거 → 구독자 | `{ id }` | delete |
| `lights` | DB 트리거 → 구독자 | `{ lights_on }` | `changed=true`인 toggle |
| `participant_joined` | DB 트리거 → 구독자 | `{ id, nickname }` | 신규 참여자 등록 |
| `cursor` | 클라이언트 broadcast | `{ p: participant_id, x, y }` (0~1) | 움직이는 동안 초당 최대 2회(BR-012) |
| Presence | 클라이언트 | key = participant_id | 접속·이탈 |

연결이 끊겼다가 다시 구독되면 클라이언트는 테이블 읽기로 전체 상태를 다시 불러온다(REQ-TREE-005).
