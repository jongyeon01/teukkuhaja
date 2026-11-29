---
doc_id: MVP-001
title: 트꾸하자
version: 1.1.0
status: Draft
owner: jongyeon
last_updated: 2026-11-28
tier: Scale
tier_evidence: { L1: false, L2: false, L3: true, L4: false, L5: false }
---

<!-- tier: spec-common §0 L1~L5 판정. 하나라도 false면 Scale. status: 사용자 승인 후 Approved로 — make-prd 변환 게이트 -->
<!-- tier_evidence 근거(원본: realtime_christmas_tree_idea_sketch.md):
     L1=false 이용 이벤트 계측(스케치 145행) + 닉네임·메시지 수집 / L2=false 참여자가 장식·메시지 작성(102~113행)
     L3=true 유료 기능 제외(136행) / L4=false 최대 5명이 함께 만든 트리 데이터 손실 시 타인 피해
     L5=false SNS 바이럴 구조로 유입 조직(83~96행) -->

> **역참조:** 이 문서는 [PLAN.md](./PLAN.md) §2 MVP 기획서 페이즈의 산출물이다.
> 원본 입력: `realtime_christmas_tree_idea_sketch.md` (아이디어 스케치) + §1 서비스 검증 산출물(PLAN.md §1).
> 값 옆의 `(제안)` 표시는 사용자 미확정 값이며 대응 `OQ-NNN`에서 확정한다.

# MVP 기획서 — 트꾸하자

## 1. 서비스 컨셉

카카오톡·SNS로 링크를 주고받는 20~30대 친구 그룹이, 설치·회원가입 없이 링크 하나로 최대 5명이 모여 **하나의 크리스마스 트리를 실시간으로 함께 꾸미고** 장식에 짧은 마음을 남기는 웹 서비스.

- 슬로건: "멀리 있어도, 같은 트리 아래."
- 핵심 제품 문장: "내 트리에 메시지를 남겨줘"보다 "우리, 지금 같은 트리를 꾸미자"를 먼저 제안한다.
- 언어·시장: 한국어 / 한국 (PLAN.md §1 산출물 1)
- 중점 품질 축: **실시간 협업 UX** — 실시간 협업 UX와 비주얼이 충돌하면 실시간 협업 UX가 이긴다 (PLAN.md §1 산출물 3)

## 2. 문제 정의

| ID     | 문제(사용자 고통)                                                         | 근거                     | 연결 기능           |
| ------ | ------------------------------------------------------------------------- | ------------------------ | ------------------- |
| PP-001 | 실제 트리는 구매·설치·보관·공간 부담 때문에 꾸미고 싶어도 실행하기 어렵다 | 스케치 7행               | F-001, F-005        |
| PP-002 | 친구들과 연말 분위기를 함께 느끼고 싶지만 시간·장소를 맞추기 어렵다       | 스케치 8행               | F-001, F-002, F-004 |
| PP-003 | 멀리 사는 친구와 하나의 트리를 함께 꾸밀 수 없다                          | 스케치 9행, 상황 B(18행) | F-006, F-007, F-010 |
| PP-004 | 메시지 중심 연말 서비스로는 "지금 함께 만드는 재미"를 느끼기 어렵다       | 스케치 10행              | F-005, F-006, F-008 |
| PP-005 | 친구들과 함께 만든 결과물을 남기거나 SNS에 공유할 수단이 없다             | 상황 C(19행)             | F-011               |

## 3. 타겟 사용자

- **첫 100명:** 카카오톡 단톡방·인스타 스토리로 링크를 주고받는 20~30대 친구 그룹(3~5명 단위)의 구성원. 집에 실제 트리를 두기 어렵거나 친구와 떨어져 사는 사람 (스케치 16~19행, 초기 가설).
- **기기/환경:** **PC·태블릿 전용**(2026-11-25 사용자 결정). 데스크톱 Chrome·Safari·Edge 최신 2개 버전, iPadOS Safari 16+, Android 태블릿 Chrome 최신 2개 버전. 지원 최소 뷰포트 폭 744px(태블릿 세로 기준 — 구현 시 실기기로 확정). **스마트폰은 사용 불가 — 모든 화면 대신 모바일 안내 페이지를 렌더링**(§7). 카카오톡·인스타그램으로 받은 링크를 스마트폰에서 열면 안내 페이지가 나온다(RISK-009).
- **제외 사용자:** 회사·동아리 등 5명 초과 단체(P2 검토), 트리를 장기 보관하려는 사용자(아카이브 P2).
- **만 14세 미만:** 공개 링크 특성상 유입 가능성을 배제할 수 없다 → `OQ-008`에서 법적 대응 판단.

## 4. 성공 지표 & 검증 가설

| ID   | 가설                                                                                  | 지표                                                                               | 목표                   | 측정 시점                                                                   | 실패 시 행동                                                                   |
| ---- | ------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ---------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| H-01 | 링크 하나로 친구를 초대하면 실제로 여러 명이 같은 트리에 모인다 (**킬 크라이테리아**) | 방당 평균 누적 참여자 수(생성자 포함, 정원 5명) | ≥ 2명 | 런칭 후 14일(2026-12-29), 생성된 방 ≥ 30개일 때만 판정 — 미만이면 판정 보류 | < 2명 → Pivot(공동 트리 컨셉 재검토) |
| H-02 | 입장한 친구는 구경에 그치지 않고 직접 꾸민다                                          | 입장 참여자 중 장식 1개 이상 등록 비율                                             | ≥ 60%           | 런칭 후 14일, 참여자 ≥ 60명                                                 | 미달 → Persevere(장식 배치 UX 개선)                                            |
| H-03 | 친구들은 실제로 **동시에** 접속해 함께 꾸민다(실시간 가치)                            | 참여자 2명 이상인 방 중 2명 이상 동시 접속이 발생한 방 비율                        | ≥ 30%           | 런칭 후 14일, 해당 방 ≥ 20개                                                | 미달 → Pivot(커서 등 실시간 요소 축소, 비동기 중심 단순화)                     |
| H-04 | 함께 꾸민 트리는 공유로 이어지고 새 방을 만든다                                       | ① 이미지 저장 또는 링크 공유가 발생한 방 비율 ② 다른 방 참여 경험자가 만든 방 비율 | ① ≥ 40% ② ≥ 10% | 런칭 후 14일, 방 ≥ 30개                                                     | 미달 → Persevere(공유 결과물 개선)                                             |

<!-- 실패 시 행동은 사전 명시. 각 지표는 §16 이벤트로 계측 가능해야 함. 목표 수치는 OQ-001에서 확정 -->

## 5. MVP 기능 범위

| ID    | 기능                       | 설명                                                                                                                                                                              | 우선순위 | 연결 PP        |
| ----- | -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | -------------- |
| F-001 | 트리 방 생성               | 버튼 한 번으로 방 생성, 8자 방 코드 기반 고유 URL 발급(F-022)                                                                                                                         | P0       | PP-001, PP-002 |
| F-002 | 닉네임 입장                | 로그인 없이 닉네임(1~10자)으로 입장, 방 안에서 닉네임 중복 불가. 생성자도 같은 절차                                                                                               | P0       | PP-002         |
| F-003 | 방 정원 제한               | 방당 **누적 입장 5명**(동시 접속 아님, 2026-11-25 사용자 결정으로 스케치의 10명에서 축소). 5명 이후 신규 입장 거부, 기존 참여자 재입장 허용                                                                                        | P0       | PP-002         |
| F-004 | 익명 세션·재입장           | "트리 만들기"·"입장" 시 Supabase 익명 인증(Anonymous Sign-In)으로 세션 생성(회원가입·로그인 화면 없음). 같은 브라우저에서 세션이 유지되면 자동 재입장, 본인 장식은 `auth.uid()`로 연결. 세션 분실(브라우저 데이터 삭제·기기 변경) 시 복구 불가(수용) | P0       | PP-002         |
| F-005 | 공동 트리 꾸미기           | 반응형 공동 트리 화면에서 장식 6종(별·하트·리본·선물 상자·종·눈송이) 선택·배치·이동 <!-- 콘텐츠 소요: 트리 일러스트 1종 + 장식 6종 SVG 직접 제작 ≈ 0.4일 (PLAN §4에서 선차감) --> | P0       | PP-001, PP-004 |
| F-006 | 장식 실시간 동기화         | 장식 생성·이동·수정·삭제가 같은 방의 모든 참여자 화면에 즉시 반영                                                                                                                 | P0       | PP-003, PP-004 |
| F-007 | 실시간 접속자·커서         | 접속 중인 참여자 닉네임 목록과 닉네임 라벨이 붙은 커서 표시, 참여 인원(n/5) 표시                                                                                                 | P0       | PP-003         |
| F-008 | 장식 메시지                | 장식에 짧은 메시지(선택, **최대 50자**) 작성, 작성 즉시 전체 공개                                                                                                                 | P0       | PP-004         |
| F-009 | 작성자 식별·본인 장식 관리 | 본인이 단 장식만 수정·삭제 가능, 타인 장식은 읽기만                                                                                                                               | P0       | PP-004         |
| F-010 | 조명 ON/OFF                | 모든 참여자가 트리 조명을 켜고 끌 수 있고 방 전체에 동기화                                                                                                                        | P0       | PP-003         |
| F-011 | 트리 이미지 저장·공유      | 현재 트리를 PNG로 저장, 초대 URL 복사, 기기 공유 시트(Web Share)로 SNS 공유                                                                                                       | P0       | PP-005         |
| F-012 | 악용 방지                  | 닉네임·메시지 금칙어 필터, 입력 길이 제한, 요청 빈도 제한, 익명 세션 생성 시 Cloudflare Turnstile(보이지 않는 CAPTCHA) 검증 <!-- 외부 의존성: Turnstile 연동 ≈ 0.3일 (PLAN §산정에서 선차감) --> <!-- 콘텐츠 소요: 한국어 금칙어 목록 확보·라이선스 확인 ≈ 0.1일 (OQ-007 해소: doublems/korean-bad-words, MIT — 라이선스 고지 포함) -->                                            | P0       | PP-002         |
| F-013 | 이용 이벤트 계측           | §16 이벤트를 1st-party 이벤트 테이블에 적재(가설 H-01~H-04 판정용)                                                                                                                | P0       | PP-002, PP-005 |
| F-014 | 개인정보 처리 고지         | 개인정보처리방침 페이지(수집 항목·보존 기간·국외 이전·문의처) — 계측·닉네임 수집에 따른 법적 고지                                                                                 | P0       | PP-002         |
| F-020 | 모바일 차단 안내 | 스마트폰 접속 시 요청한 화면 대신 안내 페이지 렌더링. 문구: "더 나은 사용 경험을 위해 PC 환경에 최적화된 서비스입니다. PC에서 접속해 주세요." 방 링크로 들어온 경우 PC 주소창에 직접 입력할 수 있도록 **방 주소(짧은 방 코드 포함)를 크게 표시**. 버튼 없음. 판별 기준은 §7 | P0 | PP-002 |
| F-021 | 문의·피드백 | 인앱 문의 폼(랜딩 푸터·트리 화면 메뉴의 모달)으로 접수 → `feedback` 테이블 저장 → Slack 채널 알림(DB 웹훅). 익명 세션 필요(없으면 Turnstile 후 생성). 답장 기능 없음 — Slack·`/admin`은 수신·열람 전용 <!-- 외부 의존성: Slack Incoming Webhook ≈ 0.2일 (PLAN §산정에서 선차감) --> | P0 | PP-002 |
| F-022 | 짧은 방 코드·코드로 입장 | 방 주소를 PC에서 손으로 칠 수 있는 8자 코드(`ABCD-EFGH`, 헷갈리는 문자 제외)로 발급. 랜딩에 "코드로 입장" 입력칸 | P0 | PP-002 |
| F-023 | 관리자 문의 확인 | 대시보드에서 만든 고정 관리자 계정 1개(이메일·비밀번호)로 `/admin`에 로그인해 문의 목록을 최신순으로 확인. 앱에 가입 화면 없음, 관리자 외 이메일 가입은 차단 | P0 | PP-002 |
| F-015 | 애니메이션 고도화          | 장식 배치·점등 시 부드러운 애니메이션                                                                                                                                             | P1       | PP-004         |
| F-016 | 추천 문구                  | 장식별 마음을 표현하는 추천 문구(스케치 33~44행 예시)                                                                                                                             | P1       | PP-004         |
| F-017 | 트리 테마 추가             | 트리 디자인 테마 선택                                                                                                                                                             | P1       | PP-001         |
| F-018 | 공유 미리보기 개선         | SNS 링크 미리보기(OG) 이미지 고도화(기본 OG는 출시 준비 페이즈에서 제작)                                                                                                          | P1       | PP-005         |
| F-019 | 지표 대시보드              | 기본 이용 지표 대시보드(MVP에서는 SQL 조회로 대체)                                                                                                                                | P1       | PP-005         |

### Phase 2 제외 (지금 안 만드는 것)

| 기능                         | 제외 이유                                                                 |
| ---------------------------- | ------------------------------------------------------------------------- |
| 회원가입/로그인              | 가벼운 진입이 핵심 원칙(스케치 189행). Supabase 익명 인증으로 식별 충분(ADR-001) |
| 익명→영구 계정 전환          | `linkIdentity`·`updateUser`로 확장 가능(ADR-001). **도입 시 spec §7 강제 트리거 발동 → 계정 삭제 F- 필수** |
| 방장·관리자 시스템           | 평등한 권한 원칙(스케치 115·187행)                                        |
| 12월 25일 0시 공동 점등식    | MVP 제외 명시(136행)                                                      |
| 메시지 지연 공개(날짜 잠금)  | "메시지는 즉시 공개" 원칙(188행)                                          |
| 유료 기능                    | MVP 제외(136행). 결제 도메인은 spec v1.1 범위 밖                          |
| 참여자 간 반응(이모지 등)    | P2(131행)                                                                 |
| 추억 아카이브·과거 트리 보관 | P2(132행)                                                                 |
| 팀·동아리·회사 단위 활용     | P2(133행), 5명 정원과 충돌                                               |
| 추가 장식·테마 커스터마이징  | P2(134행)                                                                 |
| 신고 기능                    | 출시 후 필요성 검토(190행). MVP는 금칙어·빈도 제한·정원으로 대응          |
| 카카오톡 SDK 공유            | 외부 앱 키·심사 의존. MVP는 Web Share API + URL 복사로 카카오톡 전달      |
| 공유 이미지에 메시지 포함    | 공개 SNS에 친구 메시지가 노출되는 문제 → 이미지에는 트리·장식·참여 인원만 |
| 스마트폰 지원                | 2026-11-25 사용자 결정으로 PC·태블릿 전용. 재검토 근거: 판정일의 `page_viewed(MOBILE_BLOCKED)` 비율(RISK-009) |

## 6. 사용자 플로우

### FLOW-001: 방 만들고 친구와 함께 꾸미기 — 목표 60초 (방 생성 → 첫 장식 배치)

```mermaid
flowchart TD
    A[SCR-001 랜딩: 트리 만들기] --> B[SCR-002 닉네임 입장: 생성자]
    B --> C[SCR-003 트리 꾸미기: 첫 장식 배치]
    C --> D[SCR-004 공유: 초대 링크 전송]
    D --> E[SCR-002 닉네임 입장: 초대받은 친구]
    E --> F[SCR-003 트리 꾸미기: 실시간 함께 꾸미기·조명]
    F --> G[SCR-004 공유: 트리 이미지 저장·SNS 공유]
```

### 예외 경로

| 단계    | 예외 상황                                      | 시스템 동작                                                       | 관련 화면 상태                   |
| ------- | ---------------------------------------------- | ----------------------------------------------------------------- | -------------------------------- |
| 방 생성 | 같은 사용자의 생성 빈도 초과 또는 익명 로그인 IP 제한 초과 | 생성 거부, 잠시 후 재시도 안내 (`ERR-RATE-001`)       | SCR-001 Error                    |
| 전 화면 | 스마트폰으로 접속(§7 기기 판별) | 요청한 화면 대신 모바일 안내 페이지 렌더링(문구 + 방 주소 크게 표시) | — (SCR 아님, 공통 가드) |
| 방 생성·입장 | Turnstile 검증 실패·위젯 로드 실패        | 익명 세션 미생성, 재시도 안내 (`ERR-AUTH-003`)                    | SCR-001/SCR-002 Error            |
| 입장    | 기존 참여자(같은 브라우저 익명 세션 + 이 방 참여 기록)가 링크 재방문 | 닉네임 입력 없이 자동 재입장                  | SCR-002 Loading → SCR-003 Loaded |
| 입장    | 누적 참여자 5명 도달                          | "방이 가득 찼어요" + 새 트리 만들기 CTA (`ERR-ROOM-001`)          | SCR-002 NoPermission             |
| 입장    | 닉네임 중복·금칙어·길이·허용 외 문자(이모지 등) 위반 | 입력 필드 오류 표시 (`ERR-JOIN-002`/`ERR-MOD-001`/`ERR-JOIN-001`/`ERR-JOIN-003`) | SCR-002 Error |
| 입장    | 존재하지 않는 slug                             | 404 안내 + 새 트리 만들기 CTA (`ERR-ROOM-002`)                    | SCR-002 Error                    |
| 꾸미기  | 익명 세션 없음(`ERR-AUTH-001`) 또는 이 방 참여자 아님(`ERR-AUTH-002`)으로 트리 화면 직접 접근 | SCR-002로 리다이렉트          | SCR-003 NoPermission             |
| 꾸미기  | 타인 장식 수정·삭제 시도                       | 편집 UI 미노출, Data API 직접 호출 시 RLS가 0행 반영 → 거부 (`ERR-ORN-002`) | SCR-003 Loaded 유지    |
| 꾸미기  | 실시간 연결 끊김                               | 재연결 시도 배너, 재연결 시 전체 상태 재조회                      | SCR-003 Partial                  |
| 꾸미기  | 네트워크 오프라인                              | 편집 비활성 + 오프라인 배너, 복귀 시 재조회                       | SCR-003 Offline                  |
| 꾸미기  | 조명 연타                                      | 쿨다운 동안 토글 비활성 (`ERR-LIGHT-001`)                         | SCR-003 Loaded                   |
| 공유    | 브라우저에서 이미지 다운로드·Web Share 미지원(주로 데스크톱 Web Share) | Web Share 버튼 숨김, 이미지 저장 + URL 복사로 폴백 | SCR-004 Partial |
| 문의    | 문의 전송 실패(길이 위반·빈도 초과·서버 오류) | 모달 유지 + 오류 표시 (`ERR-FB-001`/`ERR-RATE-001`), Slack 알림 실패는 사용자에게 노출하지 않음(DB 저장이 성공 기준) | SCR-001/SCR-003 Error |
| 관리자  | 로그인 실패·관리자 아닌 계정·세션 만료 | 로그인 폼 유지 + 오류 (`ERR-ADMIN-002`), 목록은 RLS로 빈 결과 (`ERR-ADMIN-001`) | SCR-006 Error/NoPermission |

<!-- Happy Path는 단 1개. 모든 mermaid 노드에 SCR-NNN 포함 -->

## 7. IA (Information Architecture)

### 사이트맵

```mermaid
graph TD
    SCR-001[랜딩] --> SCR-002[닉네임 입장]
    SCR-002 --> SCR-003[트리 꾸미기]
    SCR-003 --> SCR-004[공유]
    SCR-004 --> SCR-003
    SCR-001 --> SCR-005[개인정보처리방침]
    SCR-006[관리자 /admin]
```

### 라우트 표

| 화면             | SCR-ID  | 라우트            | 인증                                             |
| ---------------- | ------- | ----------------- | ------------------------------------------------ |
| 랜딩             | SCR-001 | `/`               | 불필요                                           |
| 닉네임 입장      | SCR-002 | `/t/[slug]/join`  | 불필요 (익명 세션 + 이 방 참여 기록이 있으면 SCR-003으로 자동 이동, "입장" 시 세션 생성) |
| 트리 꾸미기      | SCR-003 | `/t/[slug]`       | 필요 (익명 세션 + 해당 방 참여자)                |
| 공유             | SCR-004 | `/t/[slug]/share` | 필요 (익명 세션 + 해당 방 참여자)                |
| 개인정보처리방침 | SCR-005 | `/privacy`        | 불필요                                           |
| 관리자           | SCR-006 | `/admin`          | 필요 (고정 관리자 계정 로그인 — 익명 세션 불가) |

- 위생 페이지(404·에러)는 SCR이 아닌 공통 구현 항목으로 처리한다(PLAN §4).
- **모바일 안내 페이지(F-020)는 SCR이 아닌 공통 가드다.** 모든 라우트에 적용되며 `/privacy`(SCR-005)만 예외다(법적 고지는 어떤 기기에서도 열람 가능해야 함). 판별은 Next.js 요청 단계(proxy)에서 한다. 기준은 `Sec-CH-UA-Mobile: ?1` 헤더 또는 User-Agent에 `Mobi` 포함이다(MDN "Browser detection using the user agent" 권장 방식). iPadOS Safari는 데스크톱 UA를, Android 태블릿은 `Mobi` 없는 UA를 보내므로 태블릿은 통과한다. 안내 페이지에도 같은 OG 메타데이터를 넣어 카카오톡 링크 미리보기는 유지한다.
- **`/admin`(SCR-006)은 검색 노출 금지**(`noindex`), 링크는 서비스 어디에도 두지 않는다. 모바일 가드는 그대로 적용(관리자도 PC 사용).
- **링크 미리보기(OG) 문구:** 모든 페이지의 OG 설명에 "💻 PC에서 열어주세요"를 넣어 받는 사람이 누르기 전에 보게 한다(예: 제목 "트꾸하자", 설명 "친구들과 같은 트리를 실시간으로 꾸며요 · 💻 PC에서 열어주세요"). 최종 문구는 PRD `UX카피사전`에서 확정.
- **방 코드(F-022):** 라우트의 `[slug]`는 8자 방 코드다. `/t/abcdefgh`·`/t/ABCD-EFGH` 모두 정규화해 같은 방으로 연결한다.
- 익명 세션에 의존하는 SCR-002~SCR-004는 동적 렌더링으로 구현한다(Supabase 문서: 정적 렌더링 시 사용자 메타데이터가 익명 사용자 간 캐시된 사례 보고). SCR-001·SCR-005는 세션과 무관해 정적 렌더링 가능.
- **실데이터 분량(콘텐츠 소요):** 트리 일러스트 1종, 장식 SVG 6종, 금칙어 목록 1개, 개인정보처리방침 본문 1개(A4 1~2쪽), 랜딩 소개 문구 3블록. 사용자 데이터는 방당 참여자 ≤ 5명, 장식 ≤ 50개.

## 8. 화면 정의서

### SCR-001: 랜딩

**구성 요소**
| EL-ID | 요소 | 타입 | 필수 | 비고/조건 |
| ---- | ---- | ---- | ---- | ---- |
| EL-LANDING-001 | 슬로건 헤드라인 "멀리 있어도, 같은 트리 아래." | 텍스트(h1) | Y | 서버 렌더링 |
| EL-LANDING-002 | 트리 만들기 CTA | 버튼 | Y | 세션 없으면 Turnstile 검증 → `POST /auth/v1/signup`(익명) → RPC `create_room` 호출 → SCR-002 이동. 요청 중 중복 클릭 방지 |
| EL-LANDING-003 | 서비스 소개(트리 일러스트 + 만들기·초대·함께 꾸미기 3단계) | 섹션 | Y | 따뜻한 크리스마스 톤 |
| EL-LANDING-004 | 푸터(개인정보처리방침 링크·문의하기) | 링크·버튼 | Y | → SCR-005, 문의하기 → EL-LANDING-008 모달 |
| EL-LANDING-005 | 코드로 입장 입력칸 + 이동 버튼 | 텍스트 입력 | Y | 방 코드 8자(하이픈·대소문자 무시, `BR-012` 정규화) → `/t/{code}/join`. 형식 불일치는 즉시 안내, 없는 코드는 SCR-002 Error |
| EL-LANDING-008 | 문의 모달(문의 내용 1~500자 + 보내기) | 모달 폼 | Y | 세션 없으면 Turnstile → 익명 로그인 후 `POST /rest/v1/feedback`. `BR-017`·`BR-010`. SCR-003 EL-TREE-014와 같은 컴포넌트 |

**화면 상태**
| 상태 | UI |
| ---- | ---- |
| Empty | 해당 없음(정적 콘텐츠) |
| Loaded | 헤드라인·소개·CTA 표시 |
| Loading | CTA 버튼 스피너, 비활성 |
| Error | 생성 실패·빈도 제한·CAPTCHA 실패 메시지 + 재시도 |
| Offline | CTA 비활성 + "인터넷 연결을 확인해 주세요" |
| NoPermission | 해당 없음 |
| Partial | 해당 없음 |

### SCR-002: 닉네임 입장

**구성 요소**
| EL-ID | 요소 | 타입 | 필수 | 비고/조건 |
| ---- | ---- | ---- | ---- | ---- |
| EL-JOIN-001 | 참여 인원 표시 "n/5명 참여 중" | 텍스트 | Y | RPC `get_room_summary`(세션 불필요) |
| EL-JOIN-002 | 닉네임 입력 | 텍스트 입력 | Y | 1~10자, 허용 문자만(한글·영문·숫자·공백·`_` `-` `.`, 이모지 불가), `BR-002`·`BR-003`·`BR-004`·`BR-015` |
| EL-JOIN-003 | 입장 버튼 | 버튼 | Y | 세션 없으면 Turnstile 검증 → 익명 로그인(`BR-014`) → RPC `join_room` |
| EL-JOIN-006 | Turnstile 위젯 | 보이지 않는 CAPTCHA | Y | 세션이 없을 때만 로드. 토큰은 5분 유효·1회용이라 "입장" 클릭 직전에 발급받아 `signInAnonymously({ options: { captchaToken } })`에 즉시 전달, 실패·만료 시 위젯 재실행. 서버 검증(Siteverify)은 Supabase Auth CAPTCHA 보호가 수행. 실패 시 `ERR-AUTH-003` |
| EL-JOIN-007 | "만 14세 이상입니다" 확인 체크박스 | 체크박스 | Y | 체크해야 입장 버튼 활성(`BR-016`). 재입장 시에는 표시 안 함 |
| EL-JOIN-004 | 가득 참 안내 + 새 트리 만들기 CTA | 안내 블록 | N | `BR-001` 위반 시에만 노출 |
| EL-JOIN-005 | 입력 오류 메시지 | 인라인 텍스트 | N | `ERR-JOIN-001`·`ERR-JOIN-002`·`ERR-JOIN-003`·`ERR-JOIN-004`·`ERR-MOD-001` |

**화면 상태**
| 상태 | UI |
| ---- | ---- |
| Empty | 참여자 0명(생성 직후) — "첫 번째로 트리에 들어가 보세요" |
| Loaded | 참여 인원 + 닉네임 입력 |
| Loading | 저장된 익명 세션·이 방 참여 여부 확인 중(자동 재입장 판정) 스켈레톤 |
| Error | 방 없음 안내 + 새 트리 만들기 CTA, 입력 오류, 또는 CAPTCHA 실패 재시도 |
| Offline | 입장 버튼 비활성 + 연결 안내 |
| NoPermission | 정원 5명 마감 — EL-JOIN-004 |
| Partial | 해당 없음 |

### SCR-003: 트리 꾸미기

**구성 요소**
| EL-ID | 요소 | 타입 | 필수 | 비고/조건 |
| ---- | ---- | ---- | ---- | ---- |
| EL-TREE-001 | 공동 트리 캔버스 | SVG 캔버스 | Y | 좌표는 0~1 정규화(`BR-007`), 반응형 |
| EL-TREE-002 | 장식 팔레트(6종) | 선택 목록 | Y | 탭→트리 위 탭으로 배치(태블릿 터치), 드래그 배치(데스크톱) |
| EL-TREE-003 | 배치된 장식 | SVG 요소 | Y | 탭 시 메시지 보기. 본인 장식은 이동 가능 |
| EL-TREE-004 | 장식 편집 시트 | 바텀 시트 | N | 본인 장식에만: 메시지 0~50자(보이는 글자, 카운터 표시) 입력·저장·삭제(`BR-005`·`BR-006`) |
| EL-TREE-005 | 메시지 보기 말풍선 | 팝오버 | N | 타인 장식: 닉네임 + 메시지 읽기 전용. 2줄 초과 시 말줄임(…), 탭하면 전체 표시(DB 상한까지 저장된 조작 입력 대비) |
| EL-TREE-006 | 접속자 목록 + 참여 인원(n/5) | 아바타 목록 | Y | Presence 기반(private 채널) |
| EL-TREE-007 | 원격 커서(닉네임 라벨) | 오버레이 | Y | Broadcast(private 채널), **전송 2Hz**(움직일 때만, 500ms 간격) + 수신 측 보간으로 부드럽게 이동. 킬스위치로 끌 수 있음(RISK-001) |
| EL-TREE-008 | 조명 ON/OFF 토글 | 토글 | Y | `BR-009` 쿨다운 동안 비활성 |
| EL-TREE-009 | 공유 버튼 | 버튼 | Y | → SCR-004 |
| EL-TREE-010 | 연결 상태 배너 | 배너 | N | Offline/Partial 시에만 |
| EL-TREE-011 | 문의하기 메뉴 | 버튼 | Y | 헤더 메뉴 → EL-TREE-014 모달 |
| EL-TREE-014 | 문의 모달 | 모달 폼 | N | EL-LANDING-008과 같은 컴포넌트(`page_code=TREE`, `room_id` 함께 저장) |

**화면 상태**
| 상태 | UI |
| ---- | ---- |
| Empty | 장식 0개 — "첫 장식을 달아보세요" + 팔레트 강조 |
| Loaded | 트리·장식·접속자·커서·조명 표시 |
| Loading | 트리 스켈레톤 |
| Error | 상태 조회 실패 — 재시도 버튼 |
| Offline | 편집 비활성(읽기 전용) + 오프라인 배너, 복귀 시 재조회 |
| NoPermission | 익명 세션 없음 또는 이 방 참여자 아님 → SCR-002로 리다이렉트 |
| Partial | 실시간 연결 실패(DB 요청은 정상) — "실시간 연결 중…" 배너, 재연결 시 재조회 |

### SCR-004: 공유

**구성 요소**
| EL-ID | 요소 | 타입 | 필수 | 비고/조건 |
| ---- | ---- | ---- | ---- | ---- |
| EL-SHARE-001 | 트리 이미지 미리보기 | 이미지 | Y | 트리·장식·"n명이 함께 꾸민 트리"만 포함, **메시지 미포함** |
| EL-SHARE-002 | 이미지 저장 버튼 | 버튼 | Y | PNG 다운로드(다운로드 미지원 시 길게 눌러 저장 안내) |
| EL-SHARE-003 | 공유하기 버튼 | 버튼 | Y | Web Share API(미지원 시 숨김). 기본 문구: "우리 트리 같이 꾸밀래? 🎄 PC에서 열어줘" + 초대 URL |
| EL-SHARE-004 | 초대 링크 복사 버튼 + 방 코드 표시 | 버튼 | Y | `/t/{code}/join` URL 복사(복사 문구에 "PC에서 열어줘" 포함), 방 코드 `ABCD-EFGH`를 크게 표시 |
| EL-SHARE-005 | 트리로 돌아가기 | 링크 | Y | → SCR-003 |

**화면 상태**
| 상태 | UI |
| ---- | ---- |
| Empty | 장식 0개여도 빈 트리 이미지 생성(정상) |
| Loaded | 미리보기 + 저장·공유·복사 버튼 |
| Loading | 이미지 생성 중 스피너 |
| Error | 이미지 생성 실패 — 링크 복사만 노출 |
| Offline | 링크 복사만 활성 |
| NoPermission | 익명 세션 없음 또는 이 방 참여자 아님 → SCR-002로 리다이렉트 |
| Partial | Web Share·다운로드 미지원 환경 — 길게 눌러 저장 안내 + 링크 복사 |

### SCR-005: 개인정보처리방침

**구성 요소**
| EL-ID | 요소 | 타입 | 필수 | 비고/조건 |
| ---- | ---- | ---- | ---- | ---- |
| EL-PRIVACY-001 | 방침 본문(수집 항목: 익명 사용자 ID·닉네임·메시지·이용 이벤트·Supabase Auth 접속 IP, 문의 시 이메일 주소·내용 / 목적 / 보존: 2027-01-25 일괄 파기 / 국외 이전 / 만 14세 미만 이용 불가 / 문의처) | 정적 텍스트 | Y | 서버 렌더링 |
| EL-PRIVACY-002 | 시행일·버전 | 텍스트 | Y | — |

**화면 상태**
| 상태 | UI |
| ---- | ---- |
| Empty | 해당 없음 |
| Loaded | 본문 표시 |
| Loading | 해당 없음(정적) |
| Error | 해당 없음(정적) |
| Offline | 캐시된 페이지 또는 브라우저 기본 |
| NoPermission | 해당 없음 |
| Partial | 해당 없음 |

### SCR-006: 관리자

**구성 요소**
| EL-ID | 요소 | 타입 | 필수 | 비고/조건 |
| ---- | ---- | ---- | ---- | ---- |
| EL-ADMIN-001 | 로그인 폼(이메일·비밀번호·Turnstile) | 폼 | Y | `POST /auth/v1/token?grant_type=password`(`signInWithPassword`), `BR-021` |
| EL-ADMIN-002 | 문의 목록(접수 시각·화면·방 코드·내용) | 표 | Y | `GET /rest/v1/feedback` 최신순, `BR-019` |
| EL-ADMIN-003 | 로그아웃 | 버튼 | Y | `POST /auth/v1/logout` |
| EL-ADMIN-004 | 오류 메시지 | 인라인 텍스트 | N | `ERR-ADMIN-001`·`ERR-ADMIN-002` |

**화면 상태**
| 상태 | UI |
| ---- | ---- |
| Empty | 문의 0건 — "아직 문의가 없어요" |
| Loaded | 문의 목록 |
| Loading | 목록 스켈레톤 |
| Error | 로그인 실패·조회 실패 + 재시도 |
| Offline | 연결 안내 |
| NoPermission | 관리자 아닌 세션(익명 세션 포함) — 로그인 폼 표시, 목록 미조회 |
| Partial | 해당 없음 |

## 9. 도메인 규칙 & 상태 전이

### 비즈니스 규칙

| ID     | 규칙 | 강제 지점 | 에러 코드 |
| ------ | ---- | ---- | ---- |
| BR-001 | 방당 누적 참여자 최대 5명. 5명 이후 신규 입장 거부, 이미 참여한 사용자(같은 `user_id`) 재입장은 허용. 동시 입장 경쟁에서도 초과 불가 | RPC `join_room`(방 행 `FOR UPDATE` 잠금 후 재계산) | ERR-ROOM-001 |
| BR-002 | 닉네임은 앞뒤 공백 제거·NFC 정규화 후 1~10자. 허용 문자(`BR-015`)가 모두 코드포인트 1개짜리라 보이는 글자 수 = 코드포인트 수 | 화면 SCR-002 + DB CHECK(`char_length` 1~10, 정확히 일치) | ERR-JOIN-001 |
| BR-003 | 닉네임은 방 안에서 중복 불가(정규화 키 기준 비교) | RPC `join_room` + DB UNIQUE(`room_id`, `nickname_key`) | ERR-JOIN-002 |
| BR-004 | 닉네임·메시지에 금칙어 불가 | RPC `join_room` + `ornaments` BEFORE INSERT/UPDATE 트리거(`banned_words` 대조) | ERR-MOD-001 |
| BR-005 | 장식 메시지는 선택, 앞뒤 공백 제거·NFC 정규화 후 **보이는 글자** 0~50자 | 화면 SCR-003(보이는 글자 검사) + DB CHECK(코드포인트 ≤ 200 상한 — 조작 요청 대비 안전장치) | ERR-ORN-001 |
| BR-006 | 장식 수정·삭제는 작성자(장식의 participant가 `auth.uid()` 본인)만 가능. 타인 장식에 대한 요청은 0행 반영 | RLS(`ornaments` UPDATE·DELETE 정책) + 화면은 0행이면 오류로 처리 | ERR-ORN-002 |
| BR-007 | 장식 좌표는 0~1 정규화 범위, 유형은 6종 enum 중 하나. 생성 시 `participant_id`·`room_id`는 본인 참여 행과 일치해야 함 | DB CHECK·enum + RLS INSERT 정책 | ERR-ORN-003 |
| BR-008 | 방당 장식 최대 50개 | `ornaments` BEFORE INSERT 트리거 | ERR-ORN-004 |
| BR-009 | 조명은 마지막으로 처리된 요청 상태를 적용, 같은 참여자는 2초 쿨다운. `tree_rooms` 직접 UPDATE 권한 없음 | RPC `set_lights` | ERR-LIGHT-001 |
| BR-010 | 요청 빈도 제한: 익명 로그인 IP당 시간당 30회(Supabase Auth 기본값 유지 — 상향 조건은 RISK-008) / 방 생성 사용자당 시간당 20개 / 장식 생성 참여자당 분당 20개 / 이벤트 기록 사용자당 분당 50개 / **문의 접수 사용자당 시간당 5건** | Supabase Auth 설정 + RPC `create_room` + `ornaments`·`events`·`feedback` BEFORE INSERT 트리거 | ERR-RATE-001 |
| BR-011 | 방 상태 조회·쓰기는 익명 세션(JWT) 필요 | RLS(`authenticated` 역할에만 정책) | ERR-AUTH-001 |
| BR-012 | 방 코드는 하이픈 제거·대문자화로 정규화 후 조회. 형식이 맞지 않거나 존재하지 않는 방은 존재하지 않음으로 응답 | 화면 SCR-001(형식) + RPC `get_room_summary`·`join_room` | ERR-ROOM-002 |
| BR-013 | 방 상태(장식·메시지·참여자·조명) 조회·쓰기와 실시간 채널 구독·전송은 해당 방 참여자만 가능. 비참여자에게는 빈 결과 | RLS(`tree_rooms`·`participants`·`ornaments`·`realtime.messages` SELECT/INSERT 정책) | ERR-AUTH-002 |
| BR-014 | 익명 세션 생성은 Turnstile 검증 통과가 필수 | Supabase Auth CAPTCHA 보호 설정 | ERR-AUTH-003 |
| BR-015 | 닉네임 허용 문자는 한글 완성형(가-힣)·한글 자모(ㄱ-ㅎ, ㅏ-ㅣ)·영문 대소문자·숫자·공백(앞뒤 제외)·`_` `-` `.`만. 이모지·기타 기호·보이지 않는 문자 불가. 메시지는 이모지 허용(`BR-005`) | 화면 SCR-002 + DB CHECK(허용 문자 정규식) | ERR-JOIN-003 |
| BR-016 | 만 14세 미만은 이용 불가. 입장 시 "만 14세 이상입니다" 확인을 필수로 받는다(자기 확인 방식, 동의 기록은 저장하지 않음) | 화면 SCR-002 + RPC `join_room`(`age_confirmed = true` 아니면 거부) | ERR-JOIN-004 |
| BR-017 | 문의 내용은 앞뒤 공백 제거·NFC 후 보이는 글자 1~500자. 연락처(이메일 등) 입력란은 두지 않는다 | 화면 모달 + DB CHECK(내용 코드포인트 ≤ 2000 백스톱) | ERR-FB-001 |
| BR-018 | 문의 접수는 익명 세션 필요, 본인 `user_id`로만 기록. 접수 후 수정·삭제 불가 | RLS(`feedback` INSERT만 허용) | ERR-AUTH-001 |
| BR-019 | 문의 조회는 고정 관리자 계정(`auth.uid()` = 관리자 UUID, `is_anonymous = false`)만 가능. 그 외 세션은 빈 결과 | RLS(`feedback` SELECT 정책) | ERR-ADMIN-001 |
| BR-020 | 익명 사용자 외의 신규 가입(이메일 등)은 모두 거부. 관리자 계정은 대시보드에서 수동 생성 | Supabase Auth Before User Created 훅 | ERR-AUTH-004 |
| BR-021 | 관리자 로그인은 이메일·비밀번호 + Turnstile 검증 통과 필요(`OQ-013` 해소 — 로그인 폼에 Turnstile 적용) | Supabase Auth | ERR-ADMIN-002 |

<!-- 모든 BR은 하나의 ERR 코드에 매핑 -->

### 상태 전이

```mermaid
stateDiagram-v2
    [*] --> LIGHTS_OFF: 방 생성
    LIGHTS_OFF --> LIGHTS_ON: 참여자 토글(쿨다운 통과)
    LIGHTS_ON --> LIGHTS_OFF: 참여자 토글(쿨다운 통과)
```

<!-- 모든 상태 = §11 DB 컬럼과 1:1: LIGHTS_OFF = tree_rooms.lights_on false, LIGHTS_ON = true.
     정원 마감(누적 5명)은 파생값이라 저장하지 않는다. 장식은 상태 없이 생성/수정/물리 삭제 -->

### 계산 규칙

| 항목                   | 공식                                                        | 경계 조건                                                                            |
| ---------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| 정원 마감 여부         | `count(participants where room_id) >= 5`                   | `join_room`이 방 행 잠금 후 재계산                                                   |
| 문자 수                | 앞뒤 공백 제거 → NFC 정규화 → 보이는 글자 수(브라우저 내장 `Intl.Segmenter`, granularity: grapheme) | 이모지 1개 = 1자(❤️·👍🏻·👨‍👩‍👧 모두 1). `Intl.Segmenter` 미지원 브라우저는 코드포인트로 셈(더 엄격 — DB 상한을 넘지 않음). DB는 보이는 글자를 셀 수 없어 코드포인트 4배 상한만 강제 → 조작 요청은 최대 4배 길이까지 저장될 수 있음(수용, 표시 측 말줄임으로 대응). **닉네임은 허용 문자가 모두 코드포인트 1개라 DB가 1~10자를 정확히 강제**(보이는 글자 = 코드포인트) |
| 닉네임 정규화 키       | NFC → 앞뒤 공백 제거 → 영문 소문자화(DB 생성 컬럼)          | "Tom"과 "tom"은 중복                                                                 |
| 방당 평균 참여자(H-01) | 전체 참여자 수 ÷ 방 수                                      | 방 30개 미만이면 판정 보류                                                           |
| 장식 등록 비율(H-02)   | 장식 ≥1개 등록 참여자 ÷ 전체 참여자                         | 참여자 60명 미만이면 판정 보류                                                       |

## 10. 권한 매트릭스

거부는 HTTP 403이 아니라 RLS 결과로 나타난다: 조회는 **빈 결과**, 수정·삭제는 **0행 반영**. 화면은 이를 해당 ERR 코드로 변환한다.

| 역할 | 리소스 | 본인 리소스 | 타인 리소스 |
| ---- | ---- | ---- | ---- |
| 방문자(세션 없음, `anon`) | 방 요약(참여 인원·정원 여부) — RPC `get_room_summary` | R | R (slug를 아는 경우) |
| 방문자(세션 없음, `anon`) | `page_viewed` 이벤트 | W(생성만) | — |
| 방문자(세션 없음, `anon`) | 방 상태·장식·참여자·실시간 채널 | - (`ERR-AUTH-001`) | - (`ERR-AUTH-001`) |
| 익명 사용자(이 방 미참여) | 방 생성 — RPC `create_room` | W(생성) | — |
| 익명 사용자(이 방 미참여) | 참여 등록 — RPC `join_room` | W(생성) | — |
| 익명 사용자(이 방 미참여) | 이 방 상태·장식·참여자·실시간 채널 | — | - (빈 결과, `ERR-AUTH-002`) |
| 참여자(이 방) | 방 상태(장식·메시지·참여자) | R | R (같은 방만) |
| 참여자(이 방) | 장식 | R/W(생성·수정·삭제) | R만 — 수정·삭제 0행 반영 `ERR-ORN-002` (IDOR 방지) |
| 참여자(이 방) | 조명 — RPC `set_lights` | W(방 공유 리소스, 모든 참여자 동일 권한) | W(동일) |
| 참여자(이 방) | 실시간 private 채널 `room:{slug}`(Presence·커서 송수신, 변경 알림 수신) | R/W | R/W(같은 방만) — 영구 상태 변경은 DB 트리거만 송신(ADR-002) |
| 참여자(A방) | B방 상태·장식·채널 | — | - (빈 결과·구독 거부, `ERR-AUTH-002`) |
| 모든 사용자 | `tree_rooms` 직접 UPDATE, `participants` 직접 INSERT/UPDATE/DELETE, `banned_words` | - | - (권한 미부여 — RPC로만) |
| 익명 사용자·참여자 | 문의 — `feedback` | W(생성만, 본인 `user_id`) | - (조회·수정·삭제 불가 — 본인 문의도 조회 불가) |
| 관리자(고정 계정) | 문의 — `feedback` | R(전체) | R(전체) — 수정·삭제 없음 |
| 관리자(고정 계정) | 방 상태·장식·참여자·채널 | - | - (참여자가 아니므로 `BR-013` 그대로 적용) |

## 11. 데이터 모델

### ERD

```mermaid
erDiagram
    auth_users ||--o{ participants : "is"
    auth_users ||--o{ tree_rooms : creates
    auth_users ||--o{ feedback : submits
    tree_rooms ||--o{ participants : has
    tree_rooms ||--o{ ornaments : has
    participants ||--o{ ornaments : places
    auth_users {
        uuid id PK "[PII] Supabase 관리(auth.users), 익명 사용자 가명 ID"
        boolean is_anonymous "MVP에서는 항상 true"
        timestamptz created_at
        timestamptz last_sign_in_at
    }
    tree_rooms {
        uuid id PK
        text slug "UNIQUE, 방 코드 8자(A-Z 중 I·L·O 제외 23자 + 숫자 2~9 8자 = 31자 집합, 31^8 ≈ 8.5×10¹¹), 저장은 하이픈 없는 대문자, 표시는 ABCD-EFGH"
        boolean lights_on "default false, §9 LIGHTS_OFF/ON"
        uuid created_by FK "[PII] 가명 ID, auth.users ON DELETE SET NULL, 빈도 제한·H-04용"
        timestamptz created_at
        timestamptz updated_at
    }
    participants {
        uuid id PK
        uuid room_id FK
        uuid user_id FK "[PII] 가명 ID, auth.users ON DELETE CASCADE"
        text nickname "[PII] 1~10자, 허용 문자만(BR-015, 이모지 불가) 표시용"
        text nickname_key "생성 컬럼(정규화 키), UNIQUE(room_id, nickname_key)"
        timestamptz lights_toggled_at "조명 쿨다운용, nullable"
        timestamptz joined_at
    }
    ornaments {
        uuid id PK
        uuid room_id FK
        uuid participant_id FK
        ornament_type ornament_type "enum star|heart|ribbon|gift|bell|snowflake"
        numeric position_x "0~1"
        numeric position_y "0~1"
        text message "[PII] nullable, 보이는 글자 0~50자(DB 상한 코드포인트 200), 자유 입력이라 개인정보 포함 가능"
        timestamptz created_at
        timestamptz updated_at
    }
    events {
        bigint id PK
        text name "§16 이벤트명 화이트리스트"
        uuid room_id "nullable"
        uuid user_id "[PII] nullable 가명 ID(anon의 page_viewed는 null)"
        jsonb props "PII 금지"
        timestamptz created_at
    }
    banned_words {
        text word PK "금칙어(정규화 형태), 클라이언트 접근 불가"
    }
    feedback {
        bigint id PK
        uuid user_id FK "[PII] 가명 ID, auth.users ON DELETE SET NULL"
        text message "[PII] 보이는 글자 1~500자(DB 상한 코드포인트 2000), 자유 입력"
        text page_code "LANDING|TREE"
        uuid room_id "nullable, FK 없음"
        timestamptz created_at
    }
```

### 제약조건

| 테이블 | 제약 |
| ---- | ---- |
| tree_rooms | `slug` UNIQUE, CHECK(`slug` ~ '^[A-HJKMNP-Z2-9]{8}$'), FK `created_by` → `auth.users` ON DELETE SET NULL |
| participants | UNIQUE(`room_id`, `user_id`), UNIQUE(`room_id`, `nickname_key`), CHECK(`char_length(nickname)` BETWEEN 1 AND 10), CHECK(`nickname` ~ 허용 문자 정규식 — `BR-015`), FK `room_id` ON DELETE CASCADE, FK `user_id` → `auth.users` ON DELETE CASCADE |
| ornaments | CHECK(`position_x` BETWEEN 0 AND 1), CHECK(`position_y` BETWEEN 0 AND 1), CHECK(`char_length(message)` ≤ 200), FK `participant_id`·`room_id` ON DELETE CASCADE, BEFORE INSERT/UPDATE 트리거(금칙어·방당 50개·참여자당 분당 20개) |
| events | CHECK(`name` IN §16 화이트리스트), BEFORE INSERT 트리거(사용자당 분당 50개) |
| feedback | CHECK(`char_length(message)` BETWEEN 1 AND 2000), CHECK(`page_code IN ('LANDING','TREE')`), FK `user_id` → `auth.users` ON DELETE SET NULL, BEFORE INSERT 트리거(시간당 5건 — `BR-010`), AFTER INSERT Database Webhook(pg_net → Slack에 문의 내용 전문·화면·시각 전송, 웹훅 URL은 Supabase Vault 보관 — ADR-007) |
| 전 테이블 | RLS 활성. 정책은 아래 표만 존재(그 외 접근은 거부). 앱은 publishable 키 + 사용자 JWT만 사용, secret/service role 키는 마이그레이션·관리 작업 전용(ADR-002) |

**RLS 정책 (BR-006·BR-011·BR-013 강제 지점)**

`is_member(room_id)` = `exists(select 1 from participants where room_id = $1 and user_id = (select auth.uid()))` (security definer 헬퍼)

| 대상 | 역할 | 동작 | 조건 |
| ---- | ---- | ---- | ---- |
| `tree_rooms` | authenticated | SELECT | `is_member(id)` |
| `participants` | authenticated | SELECT | `is_member(room_id)` |
| `ornaments` | authenticated | SELECT | `is_member(room_id)` |
| `ornaments` | authenticated | INSERT | `participant_id`가 본인(`user_id = auth.uid()`) 참여 행이고 그 행의 `room_id`와 일치 |
| `ornaments` | authenticated | UPDATE·DELETE | `participant_id`가 본인 참여 행 |
| `events` | anon | INSERT | `name = 'page_viewed'` AND `user_id IS NULL` |
| `events` | authenticated | INSERT | `name` 화이트리스트 AND `user_id = auth.uid()` |
| `feedback` | authenticated | INSERT | `user_id = auth.uid()` AND `is_anonymous = true` |
| `feedback` | authenticated | SELECT | `auth.uid() = 관리자 UUID` AND `is_anonymous = false` (restrictive) |
| `realtime.messages` | authenticated | SELECT·INSERT | `extension IN ('broadcast','presence')` AND 토픽 `room:{slug}`의 방에 `is_member` |
| RPC `get_room_summary` | anon·authenticated | EXECUTE | 인원·정원 여부만 반환 |
| RPC `create_room`·`join_room`·`set_lights` | authenticated | EXECUTE | security definer, 함수 내부에서 `auth.uid()`·BR 검증 |

- 익명 사용자도 `authenticated` 역할이므로 모든 정책은 `is_anonymous`와 무관하게 위 조건으로만 판단한다. 영구 계정 전환(Phase 2) 도입 시 정책을 재검토한다(Supabase Advisor lint 0012).
- **파기 정책:** 사용자가 다루는 계정 기능이 없어 계정 삭제 F-는 강제 대상이 아니다(`OQ-009` 해소, 영구 계정 전환 도입 시 재판정). **2027-01-25에 전체 데이터를 일괄 파기한다**(`OQ-005` 해소): tree_rooms·participants·ornaments·events·feedback 삭제 후 `delete from auth.users where is_anonymous` 실행. 방에 참여하지 않은 익명 사용자는 생성 30일 경과 시 같은 SQL로 정리한다(Supabase는 익명 사용자 자동 정리를 제공하지 않음). 장식 삭제는 물리 삭제다. 관리자 계정(비익명)은 파기 SQL(`is_anonymous`)에서 제외되므로 서비스 종료 시 별도 삭제한다. Slack 채널에 남은 문의 알림도 같은 날 삭제한다.
- **[PII] 인벤토리:** 닉네임·장식 메시지·익명 사용자 UUID는 개인정보(또는 이에 준함)로 보호 관리한다(`OQ-008` 해소). 대상 필드: `auth.users`(가명 ID·접속 시각, **Supabase Auth가 접속 IP를 자동 기록할 수 있음 — 보존 기간은 확인 못 함**), `tree_rooms.created_by`, `participants.user_id`, `participants.nickname`, `ornaments.message`, `events.user_id`, `feedback.user_id`·`feedback.message`, Slack 채널의 문의 알림(외부 보관). 유출 영향 산정 기준(PLAN §7 유출 대응).

### 인덱스 전략 (Scale)

| 테이블 | 인덱스 | 근거(조회 패턴) |
| ---- | ---- | ---- |
| tree_rooms | UNIQUE(`slug`) | 모든 RPC·채널 토픽이 방 코드로 방 조회 |
| tree_rooms | (`created_by`, `created_at`) | 방 생성 빈도 제한 |
| participants | UNIQUE(`room_id`, `user_id`) | `is_member` RLS 검사(매 요청), 정원 계산 |
| participants | (`user_id`) | 본인 참여 방 조회, ornaments 정책 |
| ornaments | (`room_id`) | 방 상태 조회 |
| ornaments | (`participant_id`, `created_at`) | 장식 생성 빈도 제한 |
| events | (`user_id`, `created_at`) | 이벤트 빈도 제한 |
| events | (`name`, `created_at`) | 가설 지표 집계 |
| feedback | (`created_at` desc) | 관리자 목록 최신순 |
| feedback | (`user_id`, `created_at`) | 문의 빈도 제한 |

## 12. API 명세

커스텀 서버 API는 없다(ADR-002). 클라이언트는 supabase-js로 Supabase 고정 경로(`/auth/v1`, `/rest/v1`, `/rest/v1/rpc`)만 호출하며, 경로 표기는 이 세 접두사로 통일한다. 인증 "필요" = 익명 세션 JWT.

| Method | Endpoint | 인증 | 설명 | 핵심 파라미터 |
| ---- | ---- | ---- | ---- | ---- |
| POST | `/auth/v1/signup` | 불필요 | 익명 세션 생성(`signInAnonymously`) — 세션이 없을 때만 | `captcha_token`(Turnstile) |
| POST | `/rest/v1/rpc/create_room` | 필요 | 트리 방 생성 → `{ slug }`. `ref_participant`(다른 방 참여 경험, H-04)는 함수가 계산 | — |
| POST | `/rest/v1/rpc/get_room_summary` | 불필요 | 방 요약 → `{ participant_count, capacity, is_full, is_member }`(`is_member`는 세션 있을 때만 true 가능) | `slug` |
| POST | `/rest/v1/rpc/join_room` | 필요 | 닉네임 입장 → `{ participant_id }`. 이미 참여했으면 기존 행 반환(재입장) | `slug`, `nickname`, `age_confirmed`(BR-016) |
| GET | `/rest/v1/tree_rooms?slug=eq.{slug}&select=*,participants(*),ornaments(*)` | 필요 | 방 전체 상태(조명·참여자·장식). `is_mine`은 클라이언트가 `participants.user_id`와 세션 사용자 비교 | `slug` |
| POST | `/rest/v1/ornaments` | 필요 | 장식 생성 | `room_id`, `participant_id`, `ornament_type`, `position_x`, `position_y`, `message?` |
| PATCH | `/rest/v1/ornaments?id=eq.{ornamentId}` | 필요 | 본인 장식 이동·메시지 수정(`Prefer: return=representation`, 0행이면 `ERR-ORN-002`) | `position_x?`, `position_y?`, `message?` |
| DELETE | `/rest/v1/ornaments?id=eq.{ornamentId}` | 필요 | 본인 장식 삭제(0행이면 `ERR-ORN-002`) | `ornamentId` |
| POST | `/rest/v1/rpc/set_lights` | 필요 | 조명 상태 설정(마지막 요청 적용) | `slug`, `on`(bool) |
| POST | `/rest/v1/events` | 불필요(`page_viewed`) / 필요(그 외) | 이벤트 기록(§16 화이트리스트만) | `name`, `room_id?`, `user_id?`, `props` |
| POST | `/rest/v1/feedback` | 필요 | 문의 접수(`return=minimal`) | `message`, `page_code`, `room_id?` |
| POST | `/auth/v1/token?grant_type=password` | 불필요 | 관리자 로그인(`signInWithPassword`) | `email`, `password`, `captcha_token` |
| GET | `/rest/v1/feedback?order=created_at.desc` | 필요(관리자) | 문의 목록 | — |
| POST | `/auth/v1/logout` | 필요(관리자) | 관리자 로그아웃 | — |

- **실시간 채널(HTTP API 아님):** Supabase Realtime **private** 채널 `room:{slug}`(`config: { private: true }`, 대시보드 "Allow public access" 비활성). 참여자만 구독·전송(§10 `realtime.messages` 정책). Presence(`participant_id`, `nickname`), Broadcast `cursor`(`participant_id`, `x`, `y`, 2Hz·움직일 때만, 클라이언트 송신). 장식·조명 변경은 `ornaments`·`tree_rooms` AFTER 트리거가 `realtime.broadcast_changes`로 변경 행을 송신 — 수신 측은 그대로 반영하고, 재연결 시에만 상태 전체를 재조회한다.
- **화면↔API:** SCR-001 → `/auth/v1/signup`, `rpc/create_room`, `events`(page_viewed) / SCR-002 → `rpc/get_room_summary`, `/auth/v1/signup`, `rpc/join_room`, `events` / SCR-003 → `tree_rooms`(상태), `ornaments` 3종, `rpc/set_lights`, `events` / SCR-004 → `tree_rooms`(상태), `events` / SCR-005 → `events`(page_viewed) / SCR-006 → `/auth/v1/token`, `feedback`(GET), `/auth/v1/logout`. SCR-001·SCR-003은 문의 모달에서 `feedback`(POST) 추가.
<!-- 경로 표기 일관(Supabase 고정 접두사 3종). 모든 화면이 최소 1개 API에 매핑 -->

## 13. 외부 의존성 & 써드파티

| 서비스                                     | 용도                               | 실패 시 동작                                                                   | 타임아웃/폴백                                                   |
| ------------------------------------------ | ---------------------------------- | ------------------------------------------------------------------------------ | --------------------------------------------------------------- |
| Supabase Auth(익명 인증)                   | 익명 세션 발급·JWT 갱신             | 세션 생성 실패 → SCR-001/SCR-002 Error + 재시도. 기존 세션 갱신 실패 → 재로그인 불가(새 익명 사용자 = 새 참여자, RISK-005) | supabase-js 자동 갱신, 요청 10초 타임아웃 |
| Cloudflare Turnstile                       | 익명 세션 생성 전 봇 차단(BR-014)   | 위젯 로드·검증 실패 → 세션 미생성, 재시도 안내(`ERR-AUTH-003`). 기존 세션 보유자는 영향 없음 | 폴백 없음(장애 시 PLAN §7 CAPTCHA 일시 해제 절차) |
| Supabase(PostgreSQL)                       | 영구 데이터(방·참여자·장식·이벤트) | 5xx → 화면 Error 상태 + 재시도                                                 | DB 문장 5초 타임아웃, 재시도는 사용자 액션으로                  |
| Supabase Realtime | Presence·커서·변경 알림 | 연결 실패·동시 연결 200 초과(신규 연결 거부)·초당 메시지 초과(연결 종료 후 자동 재연결) → SCR-003 Partial(실시간 없이 편집 가능), 30초 간격 상태 재조회 폴백 | 무료 플랜: 동시 연결 200, 월 메시지 200만, 초당 메시지 100, 초당 Presence 20, 초과 과금 없음(월 초과 시 유예 후 이용 제한 가능). 지수 백오프 재연결(최대 30초), 탭 비활성 시 연결 해제(RISK-001) |
| Cloudflare Workers | 호스팅(정적 자산·SSR·proxy 기기 판별, 커스텀 API 없음) | 배포 실패 → 이전 버전으로 즉시 롤백. 무료 플랜: Worker 실행 요청 하루 100,000건(UTC 0시 초기화, 정적 파일 제외) 초과 시 차단(RISK-010) | — |
| Sentry                                     | 에러 트래킹·알림                   | Sentry 장애 시 서비스 영향 없음                                                | SDK 비동기 전송                                                 |
| Slack Incoming Webhook | 문의 접수 알림(F-021) — 내용 전문·화면·시각, 수신 전용 | 전송 실패해도 문의는 DB에 저장됨(웹훅은 비동기) — `/admin`에서 확인 가능 | pg_net 비동기, 재시도 없음 |
| Web Share API·Clipboard API(브라우저 내장) | SNS 공유·링크 복사                 | 미지원 → 링크 복사/길게 눌러 저장 안내 폴백                                    | —                                                               |

- **외부 AI/유료 API:** 없음. 비용 상한은 플랜 한도로 관리(`OQ-004`·`OQ-006`·`OQ-011`).
- **국외 이전 고지 대상:** Cloudflare(미국 — Workers 호스팅·Turnstile, 전 세계 엣지에서 접속 IP·브라우저 신호 처리), Sentry(미국), Slack(미국 — 문의 알림), Supabase(미국 법인 — **데이터 저장은 서울 리전**, `OQ-006` 해소). 정확한 처리 위치는 각 사 개인정보 처리 문서로 개인정보처리방침 작성 시(PLAN §7) 확인해 기재한다. 개인정보처리방침(SCR-005)에 기재한다.

## 14. 기술 스택 & ADR

### 스택

| 레이어             | 선택                                              | 이유                                       |
| ------------------ | ------------------------------------------------- | ------------------------------------------ |
| 프론트엔드         | Next.js(App Router) + TypeScript + Tailwind CSS   | 스케치 140행. 서버 렌더링 위생 기준 충족   |
| UI                 | shadcn/ui, CSS 애니메이션(필요 시 GSAP는 P1)      | 스케치 141행                               |
| 백엔드             | Supabase(RLS·RPC·트리거·CHECK), 커스텀 API 없음   | 검증을 DB 한곳에 모아 우회 불가(ADR-002)   |
| 인증               | Supabase Anonymous Sign-In + Cloudflare Turnstile | ADR-001, ADR-005                           |
| DB                 | Supabase PostgreSQL                               | 스케치 142행. 관리형, RLS                  |
| 실시간             | Supabase Realtime Broadcast + Presence(private 채널) | 스케치 143행. 영구 데이터와 일시 상태 분리 |
| 배포               | Cloudflare Workers(Next.js 어댑터: vinext, 호환성 미달 시 OpenNext) | 비용(2026-11-25 사용자 결정), ADR-006 |
| 분석               | Supabase `events` 테이블(1st-party)               | ADR-003                                    |
| 에러 트래킹        | Sentry                                            | PLAN §7 알림 채널 필수                     |
| 문의 알림          | Supabase Database Webhook(pg_net) → Slack Incoming Webhook | 서버 코드 없이 DB에서 발송, 웹훅 URL은 Vault 보관 |
| 트리 렌더링·이미지 | SVG + 클라이언트 SVG→PNG 변환                     | ADR-004                                    |

**백엔드 범위 판정:** v1에 포함 — 관리형 서비스(Supabase·Cloudflare Workers)로 한정. 커스텀 서버·서버 라우트·큐 없음(로직은 DB 함수·정책·트리거). 이 판정에 따라 PLAN §산정 용량 게이트는 화면당 1.0일 기준을 적용한다.

### ADR (되돌리기 어려운 결정만)

| ID      | 결정                                                                                                                                                                                         | 대안                                                                             | 근거                                                                                                                                     |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| ADR-001 | 익명 참여자 식별 = Supabase Anonymous Sign-In. 세션은 supabase-js가 브라우저에 보관·갱신하고, 참여자는 `participants.user_id = auth.uid()`로 연결(한 세션이 여러 방에 참여 가능) | 자체 랜덤 토큰 + DB 해시 저장(v0.1.0 결정) | 사용자 ID 발급·토큰·세션 갱신을 Supabase가 처리해 자체 인증 로직 제거, RLS에서 `auth.uid()`로 본인 장식 제한, 같은 브라우저 자동 재입장, 이후 `linkIdentity`로 영구 계정 전환 가능(2026-11-25 사용자 결정). 세션 분실 시 복구 불가는 수용(스케치 191행) |
| ADR-002 | DB 중심 구조: 클라이언트가 supabase-js로 Data API·RPC를 직접 호출하고, RLS·CHECK·트리거·security definer RPC가 유일한 강제 지점. 앱에서 secret 키 미사용. Realtime은 private 채널(`realtime.messages` RLS로 참여자만), 영구 상태 변경은 DB 트리거가 송신 | Next.js 서버 API 경유 + 사용자 JWT(v0.1.0 구조 변형), Postgres Changes 구독 | 서버 API를 두면 같은 JWT로 Data API를 직접 호출해 서버 검증을 우회할 수 있어 결국 DB에도 같은 검증이 필요(중복). DB 한곳에 두면 우회 불가. 트리거 송신은 클라이언트 위조 불가(2026-11-25 사용자 결정) |
| ADR-003 | 분석 이벤트는 Supabase `events` 테이블에 1st-party 적재(GA4 미사용)                                                                                                                          | GA4(스케치 145행 대안)                                                           | 가설 지표가 방 단위 조인(참여자·장식·공유)이라 SQL로 직접 계산 가능, 쿠키 동의·외부 전송 불필요                                          |
| ADR-004 | 트리는 SVG로 렌더링, 이미지 저장은 클라이언트에서 SVG→Canvas→PNG 변환                                                                                                                        | 서버 이미지 생성, DOM 캡처 라이브러리                                            | 의존성·서버 비용 0, 렌더 결과 일관                                                                                                       |
| ADR-005 | 익명 세션 생성에 Cloudflare Turnstile(보이지 않는 CAPTCHA) 적용 | IP 빈도 제한만(익명 로그인 IP당 시간당 30회) | Supabase 문서가 익명 로그인 남용(DB 비대화) 방지로 CAPTCHA를 강력 권장. 이동통신사 IP 공유 환경에서 IP 제한만으로는 정상 사용자가 막힐 수 있음(RISK-008)(2026-11-25 사용자 결정) |
| ADR-006 | 배포 플랫폼 = Cloudflare Workers. Next.js 어댑터는 Cloudflare 권장 vinext(베타, §0에서 `npx vinext check`로 호환성 확인), 미달 시 OpenNext 어댑터 | Vercel(v0.1~v0.4 결정) | 비용 메리트(2026-11-25 사용자 결정). vinext는 App Router·RSC·Server Actions·스트리밍 SSR·ISR·`proxy.ts` 지원을 명시(Cloudflare Next.js 가이드). 앱 서버 로직이 거의 없어(ADR-002) Workers 요청당 부담이 작음 |
| ADR-007 | 관리자 = Supabase 대시보드에서 수동 생성한 고정 영구 계정 1개. 문의 조회 RLS는 관리자 UUID 고정 비교 + `is_anonymous = false`, 비익명 신규 가입은 Before User Created 훅으로 거부 | 역할(app_metadata) 기반 다중 관리자, Supabase 대시보드에서만 확인 | 운영자 1명이라 역할 체계가 불필요하고, 익명 사용자와 같은 `authenticated` 역할이므로 UUID·`is_anonymous` 이중 확인이 가장 단순함(Supabase Advisor lint 0012). 2026-11-28 사용자 결정 |

## 15. 비기능 요구사항

| 범주   | 항목                                           | 기준                                                                                                         |
| ------ | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| 성능   | 장식 변경 → 다른 참여자 화면 반영              | p95 ≤ 1초                                                                                                    |
| 성능   | 커서 표시 | 전송 2Hz(500ms 간격), 네트워크 지연 p95 ≤ 300ms, 화면은 보간으로 끊김 없이 이동 |
| 성능   | DB 요청(RPC·Data API) 응답                     | p95 ≤ 500ms                                                                                                  |
| 성능   | 랜딩 LCP(태블릿, 4G 기준) | ≤ 2.5초 |
| 성능   | 트리 화면(장식 50개, 접속 5명) 태블릿 프레임 | 드래그 중 체감 끊김 없음(iPad 실기기 확인) |
| 확장성 | 동시 실시간 연결·메시지 | Supabase Free 한도 내: 동시 연결 ≤ 200, 초당 메시지 ≤ 100, 월 ≤ 200만(RISK-001 계산). 탭 비활성 시 연결 해제 |
| 가용성 | 실시간 장애 시                                 | 편집은 계속 가능(Data API), 상태는 재조회로 수렴                                                             |
| 보안   | 접근 제어                                      | RLS 정책(§11)·CHECK·트리거·RPC로 `BR-001`~`BR-014` 강제, Supabase Advisor 보안 경고 0건, 보안 헤더(CSP·HSTS·X-Content-Type-Options) |
| 보안   | 비밀값                                         | 클라이언트에는 publishable 키·Turnstile 사이트 키만. secret/service role 키·Turnstile 시크릿은 Supabase 대시보드·로컬 관리 환경에만 |
| 보안   | 관리자 계정 | 긴 비밀번호(16자 이상), MFA(TOTP) 적용 검토, `/admin` `noindex` |
| 보안   | 세션 페이지 렌더링                             | SCR-002~SCR-004 동적 렌더링(익명 사용자 간 캐시 혼입 방지)                                                    |
| 접근성 | 터치타겟                                       | 44×44(하한 24×24), 대비 4.5:1                                                                                |
| 접근성 | 장식 메시지                                    | 스크린리더로 장식 목록·메시지 읽기 가능(트리 SVG에 대체 목록 제공)                                           |
| 호환성 | 브라우저 | §3 기기/환경 전부(PC·태블릿). 스마트폰은 모바일 안내 페이지만 정상 표시 |

## 16. 분석 이벤트

| ID | 이벤트명 | 발생 시점 | 속성 | 측정 지표 |
| ---- | ---- | ---- | ---- | ---- |
| EVT-ROOM-001 | room_created | RPC `create_room` 성공(DB) | `room_id`, `ref_participant` | H-01(표본 수), H-04② |
| EVT-PAGE-001 | page_viewed | 각 화면·모바일 안내 페이지 진입(클라이언트, 세션 없어도 기록 — anon 허용 이벤트는 이것뿐) | `page_code`(SCR page_code 또는 `MOBILE_BLOCKED`), `room_id?` | H-01(방문→입장 전환, 모바일 차단 비율 — RISK-009) |
| EVT-JOIN-001 | participant_joined | RPC `join_room` 신규 입장 성공(DB) | `room_id`, `participant_id`, `participant_index`(1~5) | H-01 |
| EVT-JOIN-002 | join_rejected | RPC `join_room` 거부(DB) | `room_id`, `reason`(full/duplicate/moderation/length/charset/age) | H-01 보조(정원 5명 적정성) |
| EVT-ORN-001 | ornament_placed | `ornaments` AFTER INSERT 트리거(DB) | `room_id`, `participant_id`, `ornament_type`, `has_message` | H-02 |
| EVT-LIGHT-001 | lights_toggled | RPC `set_lights` 성공(DB) | `room_id`, `participant_id`, `on` | H-03 보조 |
| EVT-PRES-001 | co_presence_started | Presence 인원 2명 이상 최초 감지(세션당 1회, 클라이언트) | `room_id`, `participant_id`, `peer_count` | H-03 |
| EVT-SHARE-001 | image_saved | 트리 이미지 저장 완료(클라이언트) | `room_id`, `participant_id` | H-04① |
| EVT-SHARE-002 | link_shared | 링크 복사 또는 Web Share 완료(클라이언트) | `room_id`, `participant_id`, `method`(copy/web_share) | H-04① |
| EVT-FB-001 | feedback_submitted | `feedback` AFTER INSERT 트리거(DB) | `page_code` | — (운영 지표) |

<!-- 각 H-NN 가설을 측정하는 이벤트가 반드시 존재. 닉네임·메시지·IP는 속성에 넣지 않는다. 가명 user_id는 events.user_id 컬럼에만(props 금지) -->

## 17. 리스크 · 가정 · 미해결 질문

### 리스크

| ID       | 리스크                                                                        | 영향 | 완화                                                                                                                |
| -------- | ----------------------------------------------------------------------------- | ---- | ------------------------------------------------------------------------------------------------------------------- |
| RISK-001 | 커서 Broadcast가 Realtime 무료 한도(초당 100개·월 200만)를 소진. 1회 전송 = 송신 1 + 수신자 수로 계수 → 방 인원 n, 움직이는 시간 30%, 전송 r Hz면 방당 초당 0.3·r·n²개. **2Hz 기준**: 3명 방 5.4개/초(동시 약 18방, 30분 세션 약 9.7k → 월 약 200세션), 정원(5명) 꽉 찬 방 15개/초(동시 약 6방, 30분 세션 약 27k → 월 약 74세션). 초당 한도가 수신 포함으로 계수되는지는 확인 못 함 — 보수적으로 포함해 계산 | 상 | 2Hz + 움직일 때만 전송 + 보간, 탭 비활성 시 연결 해제. **월 사용량 70% 도달 또는 초당 한도 초과(`tenant_events`) 관측 시 커서 킬스위치(환경 변수로 커서 비활성 후 재배포)** — 접속자 목록·장식 동기화는 유지. 대안: Pro 플랜($25/월, 초당 500·월 500만) |
| RISK-002 | 공개 링크 악용(욕설·스팸·익명 사용자 대량 생성), 참여자 내부의 커서·Presence 위조 | 중   | 금칙어·빈도 제한·정원(F-012), Turnstile(ADR-005), private 채널로 비참여자 차단·영구 상태는 DB 트리거만 송신(ADR-002). 커서 위조는 표시 영향만이라 수용. 신고 기능은 출시 후 검토. 방 코드 8자로 줄어 무차별 추측 여지가 생기지만 31^8 공간 대비 방 수가 적고 정원 5명 제한이 있어 수용(anon `get_room_summary` 호출 빈도 제한은 플랫폼 기본값 — 확인 못 함) |
| RISK-003 | 시즌 의존 — 12/25 이후 가치 급감, 일정 지연 시 검증 기간 소멸                 | 상   | PLAN 진척 체크포인트·버퍼, 지렛대 4 컷 후보 사전 지정(PLAN §1)                                                      |
| RISK-004 | 태블릿 Safari에서 PNG 다운로드 동작 차이, `Intl.Segmenter` 구버전 지원 여부(확인 못 함) | 하 | 폴백(이미지 길게 눌러 저장 안내·링크 복사), 구현 페이즈 iPad 실기기 확인 |
| RISK-005 | 익명 세션 분실(브라우저 데이터 삭제·기기 변경)로 같은 사람이 재입장 시 자리를 하나 더 차지 → 정원 조기 소진. 정원 5명이라 1회 분실이 정원의 20%를 차지 | 중 | 수용(스케치 191행), `join_rejected(full)` 이벤트로 관찰. full 거부가 판정일까지 방의 10% 이상에서 발생하면 "기존 참여자 자리 이어받기"를 backlog에서 검토 |
| RISK-006 | Turnstile이 일부 브라우저(구형 태블릿·광고 차단 확장)에서 실패하거나 지연(확인 못 함) | 하 | 구현 페이즈 실기기 확인, 실패율 높으면 Supabase Auth CAPTCHA 해제 + IP 제한 강화로 전환(PLAN §7 절차) |
| RISK-007 | anon `page_viewed` INSERT 허용으로 이벤트 테이블 스팸 | 하   | 허용 이벤트 1종·컬럼 제한, 테이블 크기 모니터링, 이상 시 anon 정책 즉시 삭제(킬스위치 — 기능 영향은 방문 지표뿐) |
| RISK-008 | 공용 IP(회사·학교·공용 Wi-Fi)에서 여러 사람이 동시에 처음 입장하면 익명 로그인 IP 제한(시간당 30회)에 걸림 | 하 | 스마트폰 차단으로 이동통신사 IP 공유 위험이 사라져 **출시 시 30회 유지**(Turnstile이 봇을 막으므로 IP 제한은 보조 수단). 익명 로그인 429·`ERR-RATE-001`이 1건이라도 관측되면 100회로 상향 — 대시보드 설정만 바꾸면 됨 |
| RISK-009 | 스마트폰 차단 — 카카오톡·인스타로 받은 링크를 대부분 스마트폰에서 열 가능성이 높아, 안내 페이지에서 이탈하면 H-01(방당 참여자)·H-03(동시 접속)이 구조적으로 낮아질 수 있음 | 상 | 누르기 전: OG 미리보기·공유 기본 문구에 "PC에서 열어주세요". 누른 뒤: 안내 페이지에 방 주소 크게 표시 → PC 주소창 입력 또는 랜딩 "코드로 입장"(F-022). `page_viewed(MOBILE_BLOCKED)` 수를 판정일에 함께 보고 |
| RISK-010 | Cloudflare Workers 무료 플랜 한도 — 요청당 CPU 10ms(외부 대기 시간 제외), Worker 실행 요청 하루 100,000건(초과 시 차단). 정적 파일(JS·CSS·SVG·정적 HTML)은 무료·무제한이고 한도에 포함되지 않지만, **모바일 차단 proxy를 거치는 모든 페이지 HTML은 Worker 실행이라 한도에 포함**된다. SSR이 10ms를 넘거나 시즌 피크에 일일 한도 초과 시 요청 실패 | 중 | ① proxy 대상은 페이지 경로만 — `_next/static`·이미지·폰트 등 정적 파일은 matcher에서 제외하고 vinext 기본 `runWorkerFirst`(`_next/static` 제외 전 경로)는 유지하되 트리·장식 SVG는 `public/` 대신 import로 `_next/static`에 배치(2026-11-28, vinext 소스 확인) ② 장식·조명 등 데이터 요청은 브라우저→Supabase 직통이라 Worker 요청이 아님(ADR-002) ③ §0에서 SCR-002~004 SSR CPU 실측 ④ 한도 근접 시 Workers Paid 전환: 계정 기준 월 최소 $5, 월 1,000만 요청·3,000만 CPU ms 포함, 초과 100만 요청당 $0.30·100만 CPU ms당 $0.02 |
| RISK-011 | 백그라운드 탭 복귀 시 만료된 JWT로 Realtime 채널이 재연결될 수 있음(supabase-js 이슈 #2613, 조사 시점 열림) | 중 | 탭 복귀(`visibilitychange`) 시 세션 확인 후 채널 재구독 + 상태 전체 재조회, QA에 "토큰 만료 후 탭 복귀" 케이스 추가 |
| RISK-012 | 관리자 계정 탈취 시 전체 문의 열람 | 중 | 긴 비밀번호·MFA 검토, 관리자 외 비익명 계정 생성 차단(BR-020), 로그인 Turnstile |
| RISK-013 | Slack 웹훅 URL 유출 시 채널 스팸 | 하 | URL은 Supabase Vault에만 보관(앱·저장소에 두지 않음), 유출 시 Slack에서 URL 재발급 |

### 미해결 질문

| ID     | 질문                                                                                           | 담당     | 기한           | 차단 대상                  |
| ------ | ---------------------------------------------------------------------------------------------- | -------- | -------------- | -------------------------- |
| OQ-001 | ~~H-01~H-04 목표 수치·표본 조건~~ **해소(2026-11-25): §4 값 그대로 확정** | jongyeon | 해소 | — |
| OQ-002 | ~~방당 장식 최대 개수~~ **해소(2026-11-25): 50개**(BR-008) | jongyeon | 해소 | — |
| OQ-003 | ~~요청 빈도 제한 수치~~ **해소(2026-11-25): BR-010 값 확정.** 익명 로그인 IP 제한은 30회 유지, 상향 조건은 RISK-008 | jongyeon | 해소 | — |
| OQ-004 | ~~Supabase 무료 플랜 Realtime 한도~~ **해소(2026-11-25, 사용자 조사 + Supabase 사용량 문서): §13 Supabase Realtime 행 참조.** Broadcast는 송신 1 + 수신자 수로 계수 | jongyeon | 해소 | — |
| OQ-005 | ~~데이터 보존 기간~~ **해소(2026-11-25): 2027-01-25 일괄 파기, 미참여 익명 사용자 30일 후 정리**(§11 파기 정책) | jongyeon | 해소 | — |
| OQ-006 | ~~Supabase 리전·Workers 무료 플랜 상업 이용~~ **해소(2026-11-25): Supabase 서울 리전 사용, Workers 무료 플랜 상업 이용 가능**(약관 2.2(h) 신용카드 직접 처리 금지는 결제 없어 해당 없음) | jongyeon | 해소 | — |
| OQ-007 | ~~금칙어 목록 출처·라이선스~~ **해소(2026-11-25): `doublems/korean-bad-words`(GitHub, MIT 라이선스 — 사용자 확인).** MIT 조건에 따라 저작권·라이선스 고지를 저장소에 포함 | jongyeon | 해소 | — |
| OQ-008 | ~~개인정보 해당 여부·Auth IP·만 14세 미만~~ **해소(2026-11-25, 사용자 검토):** 닉네임·메시지·익명 UUID는 보호 대상, Auth IP 기록 가능성은 방침에 고지, 만 14세 미만은 이용 제한(BR-016) | jongyeon | 해소 | — |
| OQ-009 | ~~익명 인증이 spec §7 "회원/계정 기능" 강제 트리거에 해당하는가~~ **해소(2026-11-25): 미해당** — 사용자 대면 계정·자격 증명·재로그인이 없어 계정 삭제 F- 불필요. 영구 계정 전환(Phase 2) 도입 시 재판정 | jongyeon | 해소 | — |
| OQ-010 | ~~supabase-js가 갱신된 JWT를 Realtime에 자동 전달하는지~~ **해소(2026-11-25, 사용자 조사): 자동 전달** — `SupabaseClient.ts`가 Auth `TOKEN_REFRESHED`·`SIGNED_IN`·`INITIAL_SESSION` 이벤트에서 `realtime.setAuth(token)` 호출, 수동 `setAuth()` 불필요(단일 클라이언트 구성 전제). 예외: 백그라운드 탭 복귀 시 만료 JWT로 재연결될 수 있는 공개 이슈(supabase-js #2613, 조사 시점 열림) → RISK-011 | jongyeon | 해소 | — |
| OQ-011 | ~~Turnstile 무료 사용 조건~~ **해소(2026-11-25, 사용자 조사): 무료** — 계정당 위젯 20개, 인증 요청 무제한, 위젯당 호스트명 10개, 상업 이용 가능, Cloudflare 호스팅 불필요, 분석 7일, 브랜딩 제거 불가. 토큰은 5분 유효·1회용(Cloudflare Turnstile Plans 문서) | jongyeon | 해소 | — |
| OQ-012 | ~~문의 이메일 주소~~ **해소(2026-11-25): 개발자 전용 이메일 사용**(서비스 전용 주소 없음). 주소 값은 이 문서에 적지 않고 구현 설정값으로 관리 | jongyeon | 해소 | — |
| OQ-013 | ~~CAPTCHA가 관리자 로그인에도 적용되는가~~ **해소(2026-11-28, 사용자 결정): 관리자 로그인 폼에 Turnstile 적용**(BR-021). 실제 강제 여부는 구현 시 확인 | jongyeon | 해소 | — |
| OQ-014 | ~~Slack 알림 내용~~ **해소(2026-11-28, 사용자 결정): 문의 내용 전문을 Slack으로 받기만 함**(답장·처리 기능 없음). 답장 이메일 입력란은 제거 | jongyeon | 해소 | — |

## 18. 추적성 매트릭스

| Pain Point | 기능  | 화면             | API                                                                                                       | 지표                                                |
| ---------- | ----- | ---------------- | --------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| PP-001     | F-001 | SCR-001          | `POST /rest/v1/rpc/create_room`| H-01                                                |
| PP-001     | F-005 | SCR-003          | `POST /rest/v1/ornaments`| H-02                                                |
| PP-002     | F-002 | SCR-002          | `POST /rest/v1/rpc/join_room`| H-01                                                |
| PP-002     | F-003 | SCR-002          | `POST /rest/v1/rpc/join_room`| H-01                                                |
| PP-002     | F-004 | SCR-002          | `POST /rest/v1/rpc/get_room_summary`, `POST /auth/v1/signup`| H-01                                                |
| PP-002     | F-012 | SCR-002, SCR-003 | `POST /rest/v1/rpc/join_room`, `POST /rest/v1/ornaments`, `POST /auth/v1/signup`| — (자동화 테스트)                                   |
| PP-002     | F-013 | SCR-001~SCR-005  | `POST /rest/v1/events`| H-01~H-04                                           |
| PP-002     | F-014 | SCR-005          | `POST /rest/v1/events`| — (자동화 테스트: `/privacy` 서버 렌더링 본문 존재) |
| PP-002     | F-020 | 공통 가드(전 SCR, SCR-005 제외) | `POST /rest/v1/events` | H-01 보조(`page_viewed(MOBILE_BLOCKED)`) |
| PP-002     | F-022 | SCR-001, SCR-004 | `POST /rest/v1/rpc/get_room_summary`, `POST /rest/v1/rpc/create_room` | H-01 |
| PP-002     | F-021 | SCR-001, SCR-003 | `POST /rest/v1/feedback` | — (운영: EVT-FB-001) |
| PP-002     | F-023 | SCR-006 | `GET /rest/v1/feedback` | — (자동화 테스트: 익명 세션 문의 조회 빈 결과) |
| PP-003     | F-006 | SCR-003          | `GET /rest/v1/tree_rooms`| H-03                                                |
| PP-003     | F-007 | SCR-003          | `GET /rest/v1/tree_rooms`| H-03                                                |
| PP-003     | F-010 | SCR-003          | `POST /rest/v1/rpc/set_lights`| H-03                                                |
| PP-004     | F-008 | SCR-003          | `POST /rest/v1/ornaments`| H-02                                                |
| PP-004     | F-009 | SCR-003          | `PATCH /rest/v1/ornaments`, `DELETE /rest/v1/ornaments`| — (자동화 테스트: 타인 장식 0행 반영)               |
| PP-005     | F-011 | SCR-004          | `GET /rest/v1/tree_rooms`| H-04                                                |

<!-- 정합성 검사 4항목 통과. 가설은 검증 대상 기능에 매핑. P1(F-015~F-019)은 출시 범위 밖 -->

## 19. 용어 사전

| 용어        | 정의                                                      | 쓰지 말 것                                  |
| ----------- | --------------------------------------------------------- | ------------------------------------------- |
| 트리 방     | 고유 URL로 식별되는 공동 트리 1개와 그 참여자 집합        | 방장 방, 내 트리                            |
| 방 코드     | 방을 식별하는 8자 코드(`ABCD-EFGH`). URL의 `[slug]`와 같은 값 | 방 번호, 비밀번호(접근 비밀로 오해) |
| 참여자      | 익명 세션으로 닉네임을 등록해 방에 입장한 사람(누적, 최대 5명) | 회원, 유저 계정, 방장                 |
| 접속자      | 지금 트리 화면에 연결된 참여자(Presence 기준)             | 참여자(혼동 금지 — 정원은 누적 참여자 기준) |
| 장식        | 트리에 배치한 오브젝트 1개(6종 중 하나), 메시지 선택 포함 | 스티커, 카드                                |
| 메시지      | 장식에 붙은 보이는 글자 0~50자 텍스트, 작성 즉시 전체 공개 | 편지(지연 공개 연상)                        |
| 모바일 안내 페이지 | 스마트폰 접속 시 모든 화면 대신 보이는 안내(F-020). SCR이 아닌 공통 가드 | 모바일 버전, 에러 페이지 |
| 조명        | 방 전체에 공유되는 트리 점등 상태(ON/OFF)                 | 점등식(제외 기능)                           |
| 익명 세션   | Supabase 익명 인증으로 발급돼 브라우저에 보관되는 세션(JWT). 한 세션 = 한 익명 사용자(`auth.uid()`), 여러 방 참여 가능 | 로그인, 회원, 계정(사용자 대면 계정 기능 연상) |
| 익명 사용자 | 익명 세션의 주체. 방에 입장해야 참여자가 됨                | 참여자(혼동 금지)                           |
| 문의        | 문의 모달로 접수된 의견·버그 제보 1건. 관리자만 열람 | 피드백 게시판, 리뷰 |
| 관리자      | `/admin`에 로그인하는 고정 영구 계정 1개(운영자) | 방장, 회원 |

## 20. 출시 기준 (Definition of Done)

- [ ] P0 기능 F-001~F-014·F-020~F-023 전부 PRD 수용기준(AC 4종 + 권한 AC-5) 통과
- [ ] `BR-001`(정원)·`BR-003`(중복)의 동시 요청 경쟁 테스트 통과
- [ ] RLS 자동화 테스트 통과(`supabase test db`, 익명 사용자 2명 교차): 타인 장식 수정·삭제 0행(`BR-006`), 비참여 방 상태 빈 결과(`BR-013`), 세션 없이 테이블 조회 거부(`BR-011`), 비참여자 private 채널 구독 거부, `tree_rooms`·`participants` 직접 쓰기 거부
- [ ] 2개 기기 이상 동시 접속에서 장식·조명·커서 동기화 실측(§15 수치)
- [ ] 데스크톱 Chrome·Safari·Edge, iPad Safari, Android 태블릿 Chrome에서 FLOW-001 완주 + iPhone·Android 폰·카카오톡 인앱 브라우저에서 모바일 안내 페이지 노출 확인
- [ ] §16 이벤트 9종 발화 실측(events 테이블 조회)
- [ ] Supabase Advisor 보안 경고 0건(lint 0012 익명 로그인은 의도된 INFO로 확인)
- [ ] Turnstile + 익명 로그인을 데스크톱·iPad Safari·Android 태블릿에서 통과
- [ ] 탭을 1시간 이상 백그라운드에 둔 뒤 복귀해도 Presence·커서·장식 동기화가 복구(RISK-011)
- [ ] Cloudflare Workers에서 SCR-002~SCR-004 SSR이 무료 플랜 CPU 한도 내에서 동작하거나 Paid 전환 결정 완료(RISK-010)
- [ ] 개인정보처리방침(SCR-005) 게시 — 스마트폰에서도 열람 가능 확인
- [ ] 닉네임에 이모지·허용 외 문자 입력 시 화면과 DB CHECK 모두 거부(`BR-015`), 메시지는 이모지 저장 가능
- [ ] 문의 모달(F-021)로 접수 시 `feedback` 저장 + Slack 알림 수신, 익명 세션으로 `feedback` 조회 시 빈 결과(`BR-019`)
- [ ] `/admin`(F-023): 관리자 로그인 후 목록 표시, 이메일 신규 가입 시도 거부(`BR-020`), `noindex` 확인
- [ ] 방 코드(F-022): 소문자·하이픈 없이 입력해도 입장, 형식 오류·없는 코드는 `ERR-ROOM-002`, 모바일 안내 페이지에 방 주소 표시
- [ ] 카카오톡에 링크 공유 시 미리보기에 "PC에서 열어주세요" 문구 노출(실제 카카오톡 미리보기로 확인)
- [ ] 모든 OQ 해소 또는 Phase 2 이관
- [ ] 추적성 매트릭스 정합성 4항목 통과

---

## 5A. 기능 의존성 & 시퀀싱

```mermaid
graph LR
    F-001 --> F-002
    F-002 --> F-003
    F-002 --> F-004
    F-004 --> F-005
    F-005 --> F-006
    F-005 --> F-008
    F-005 --> F-009
    F-005 --> F-011
    F-006 --> F-007
    F-006 --> F-010
    F-012
    F-013
    F-014
```

| 기능  | 선행 조건            | 병렬 가능    | 스프린트   | 임계 경로 |
| ----- | -------------------- | ------------ | ---------- | --------- |
| F-001 | DB 스키마·RLS·RPC    | —            | S1(백엔드) | ✓         |
| F-002 | F-001                | F-012        | S1         | ✓         |
| F-003 | F-002                | F-004        | S1         | —         |
| F-004 | F-002, Auth 익명 로그인·Turnstile 설정 | F-003 | S1 | ✓ |
| F-005 | F-004, 트리·장식 SVG | F-013        | S2(화면)   | ✓         |
| F-006 | F-005                | F-008, F-009 | S2         | ✓         |
| F-007 | F-006                | F-010        | S2         | ✓         |
| F-008 | F-005                | F-006        | S2         | —         |
| F-009 | F-005                | F-008        | S2         | —         |
| F-010 | F-006                | F-007        | S2         | —         |
| F-011 | F-005                | F-006~F-010  | S2         | —         |
| F-012 | —                    | F-002, F-008 | S1         | —         |
| F-013 | events 테이블        | 전부         | S1~S2      | —         |
| F-014 | OQ-005, OQ-008       | 전부         | S2         | —         |
| F-020 | 기기 판별(proxy)      | 전부         | S1         | —         |
| F-021 | events·Turnstile, Slack 웹훅 | 전부 | S2 | — |
| F-022 | F-001                | F-002        | S1         | —         |
| F-023 | F-021, 관리자 계정·Before User Created 훅 | F-005~F-011 | S2 | — |

## 21. 팀 협업 & 승인(RACI)

| 섹션 그룹        | R        | A(1명)   | C             | I           |
| ---------------- | -------- | -------- | ------------- | ----------- |
| 기획·가설(§1~§5) | jongyeon | jongyeon | 게릴라 테스터 | —           |
| 설계(§9~§14)     | jongyeon | jongyeon | —             | —           |
| 구현·QA          | jongyeon | jongyeon | 게릴라 테스터 | —           |
| 출시·판정        | jongyeon | jongyeon | —             | 초기 사용자 |

## 22. 변경 이력

| 일자       | 버전  | 변경                          | 사유(왜)                       | 결정자   |
| ---------- | ----- | ----------------------------- | ------------------------------ | -------- |
| 2026-11-22 | 0.1.0 | 아이디어 스케치에서 초안 생성 | make-plan §2 MVP 기획서 페이즈 | jongyeon |
| 2026-11-25 | 0.2.0 | 참여자 식별을 자체 토큰 → Supabase 익명 인증으로 변경, 커스텀 API 제거(DB 중심), Turnstile 추가, 길이 기준은 보이는 글자 유지(DB는 코드포인트 4배 상한), OQ-009 해소, BR-013·BR-014·RISK-006~008·OQ-009~011 추가 | 자체 인증 로직 제거, RLS로 본인 장식 제한, 자동 재입장, 계정 연동 확장성(사용자 결정) | jongyeon |
| 2026-11-25 | 0.3.0 | 스마트폰 차단(F-020 모바일 안내 페이지, PC·태블릿 전용), 문의·피드백 이메일(F-021), 닉네임 이모지 금지(BR-015 허용 문자 화이트리스트 → DB가 1~10자 정확 강제), RISK-009·OQ-012 추가 | 사용자 결정 | jongyeon |
| 2026-11-25 | 0.4.0 | 모바일 안내 문구 확정, 안내 페이지 버튼 제거·방 주소 표시, 짧은 방 코드·코드로 입장(F-022), OG·공유 문구에 "PC에서 열어주세요" | RISK-009 완화(사용자 결정) | jongyeon |
| 2026-11-25 | 0.5.0 | 배포를 Vercel → Cloudflare Workers로 변경(ADR-006), OQ-010·OQ-011 해소(사용자 조사), RISK-010·RISK-011 추가, Turnstile 토큰 5분·1회용 반영 | 비용(사용자 결정) | jongyeon |
| 2026-11-25 | 0.6.0 | Workers Paid 요금·정적 파일 한도 제외 반영(OQ-006 일부 해소), proxy 경로 제외 규칙을 RISK-010 완화책에 추가 | 사용자 제공 캡처 | jongyeon |
| 2026-11-25 | 0.7.0 | OQ-001~008·012 해소(장식 50개, 빈도 제한 20/20/50/30, 2027-01-25 파기, 서울 리전, 금칙어 MIT 목록, 개발자 이메일), BR-016 만 14세 확인 추가, Realtime 무료 한도 반영·커서 10Hz→2Hz+보간·킬스위치, H-01 판정일 12/24 정정 | 사용자 결정·조사 | jongyeon |
| 2026-11-25 | 0.8.0 | 방 정원 10명 → 5명(F-003·BR-001·화면 표시·계산 규칙·이벤트·용어), RISK-001 최악 케이스 재계산, RISK-005 영향 중으로 상향 | 사용자 결정 | jongyeon |
| 2026-11-25 | 0.9.0 | H-01 목표 3명 → 2명(정원 5명 축소 반영), 목표와 킬 기준(2명 미만 Pivot) 일치 | 사용자 결정 | jongyeon |
| 2026-11-25 | 1.0.0 | 승인(status: Approved) — make-prd 변환 게이트 통과 | 사용자 검토 완료 | jongyeon |
| 2026-11-26 | 1.0.1 | 정합성 패치: §11 트리거 수치를 BR-008·BR-010 확정값(50개·분당 20개·이벤트 분당 50개)으로, §12 `join_room`에 `age_confirmed`(BR-016), §16 `join_rejected.reason`에 charset·age 추가 | make-prd 정독 중 발견된 MVP 내부 불일치(결정값 변경 없음) | jongyeon |
| 2026-11-28 | 1.1.0 | [부분 수정·T4] 추가 F-023, SCR-006, BR-017~BR-021, ERR-FB-001·ERR-ADMIN-001·ERR-ADMIN-002·ERR-AUTH-004, EVT-FB-001, ADR-007, RISK-012~013, OQ-013~014 / 변경 F-021(mailto → 인앱 폼·DB·Slack), BR-010(문의 빈도 추가), H-01 판정일 12/24→12/29 / 폐기 없음 | 문의를 관리자 페이지와 Slack으로 받기 위해. 같은 날 검토 반영: 답장 이메일 입력란 제거, OQ-013(관리자 로그인 Turnstile)·OQ-014(Slack 내용 전문 수신 전용) 해소. 출시일 12/15로 연기(사용자 결정) | jongyeon |
| 2026-11-29 | 1.1.0 | [재승인 전 보완] 서비스명 확정: "우리들의 작은 트리"(가칭) → "트꾸하자" — 제목·OG 예시 문구 변경 | 사용자 결정 | jongyeon |
