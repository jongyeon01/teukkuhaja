---
version: alpha
name: 트꾸하자 — 다꾸 노트 스티커
description: 모눈 노트 위에 친구들과 스티커를 붙이듯 트리를 꾸미는 웹 서비스의 시각 시스템
colors:
  primary: "#C9361F"
  on-primary: "#FFFFFF"
  ink: "#1F2A44"
  ink-soft: "#556177"
  paper: "#FBFCF8"
  paper-grid: "#DCE6EF"
  surface: "#FFFFFF"
  surface-sunken: "#F3F6F9"
  line: "#C5D0DC"
  line-soft: "#E3E9F0"
  line-strong: "#9AA8BA"
  note: "#FFE680"
  tree-leaf: "#1E7A4C"
  tree-leaf-light: "#23885A"
  tree-trunk: "#8A5A36"
  tree-garland: "#F2B826"
  bulb-gold: "#FFD84D"
  bulb-coral: "#FF7B5C"
  bulb-sky: "#7CC8FF"
  bulb-off: "#B7C0CC"
  star-off: "#E6DCAE"
  ornament-red: "#E5482F"
  ornament-gold: "#F2B826"
  ornament-blue: "#6FB7E8"
  ornament-pink: "#F29BB8"
  ornament-brown: "#B8763E"
  ornament-purple: "#C9A7F0"
  friend-1: "#F2B826"
  friend-2: "#6FB7E8"
  friend-3: "#F29BB8"
  friend-4: "#8FD19E"
  friend-5: "#C9A7F0"
typography:
  display:
    fontFamily: Gaegu
    fontSize: 4.25rem
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: -0.5px
  headline:
    fontFamily: Gaegu
    fontSize: 2.125rem
    fontWeight: 700
    lineHeight: 1.15
  title:
    fontFamily: Gaegu
    fontSize: 1.875rem
    fontWeight: 700
    lineHeight: 1.2
  button:
    fontFamily: Gaegu
    fontSize: 1.4375rem
    fontWeight: 700
    lineHeight: 1
  note:
    fontFamily: Gaegu
    fontSize: 1.375rem
    fontWeight: 700
    lineHeight: 1.15
  body-lg:
    fontFamily: IBM Plex Sans KR
    fontSize: 1.125rem
    fontWeight: 400
    lineHeight: 1.6
  body-md:
    fontFamily: IBM Plex Sans KR
    fontSize: 0.9375rem
    fontWeight: 400
    lineHeight: 1.6
  body-sm:
    fontFamily: IBM Plex Sans KR
    fontSize: 0.8125rem
    fontWeight: 400
    lineHeight: 1.65
  label:
    fontFamily: IBM Plex Sans KR
    fontSize: 0.9375rem
    fontWeight: 600
    lineHeight: 1.4
  caption:
    fontFamily: IBM Plex Sans KR
    fontSize: 0.75rem
    fontWeight: 600
    lineHeight: 1.3
rounded:
  xs: 4px
  sm: 6px
  md: 8px
  lg: 10px
  xl: 12px
  sheet: 18px
  full: 9999px
spacing:
  xs: 6px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  2xl: 32px
  grid: 24px
components:
  page:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.body-md}"
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.button}"
    rounded: "{rounded.xl}"
    height: 56px
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.lg}"
    height: 52px
  text-field:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body-lg}"
    rounded: "{rounded.md}"
    height: 52px
    padding: 16px
  choice:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body-md}"
    rounded: "{rounded.md}"
    height: 52px
  helper-text:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink-soft}"
    typography: "{typography.body-sm}"
  notice-banner:
    backgroundColor: "{colors.note}"
    textColor: "{colors.ink}"
    typography: "{typography.body-md}"
    padding: 12px
  message-note:
    backgroundColor: "{colors.note}"
    textColor: "{colors.ink}"
    typography: "{typography.note}"
    width: 140px
    padding: 16px
  message-note-author:
    backgroundColor: "{colors.note}"
    textColor: "{colors.ink}"
    typography: "{typography.caption}"
  panel:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    padding: 16px
  sheet:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sheet}"
    width: 440px
  link-field:
    backgroundColor: "{colors.surface-sunken}"
    textColor: "{colors.ink}"
    typography: "{typography.body-md}"
    rounded: "{rounded.md}"
    padding: 14px
  seat-badge:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.caption}"
    rounded: "{rounded.full}"
    size: 76px
  palette-swatch:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.full}"
    size: 54px
  friend-avatar-1:
    backgroundColor: "{colors.friend-1}"
    textColor: "{colors.ink}"
    rounded: "{rounded.full}"
    size: 28px
  friend-avatar-2:
    backgroundColor: "{colors.friend-2}"
    textColor: "{colors.ink}"
    rounded: "{rounded.full}"
    size: 28px
  friend-avatar-3:
    backgroundColor: "{colors.friend-3}"
    textColor: "{colors.ink}"
    rounded: "{rounded.full}"
    size: 28px
  friend-avatar-4:
    backgroundColor: "{colors.friend-4}"
    textColor: "{colors.ink}"
    rounded: "{rounded.full}"
    size: 28px
  friend-avatar-5:
    backgroundColor: "{colors.friend-5}"
    textColor: "{colors.ink}"
    rounded: "{rounded.full}"
    size: 28px
  cursor-label:
    backgroundColor: "{colors.friend-2}"
    textColor: "{colors.ink}"
    typography: "{typography.caption}"
    rounded: "{rounded.xs}"
  tree:
    backgroundColor: "{colors.tree-leaf}"
  tree-lit-side:
    backgroundColor: "{colors.tree-leaf-light}"
  tree-trunk:
    backgroundColor: "{colors.tree-trunk}"
  tree-garland:
    backgroundColor: "{colors.tree-garland}"
  tree-light-on-gold:
    backgroundColor: "{colors.bulb-gold}"
  tree-light-on-coral:
    backgroundColor: "{colors.bulb-coral}"
  tree-light-on-sky:
    backgroundColor: "{colors.bulb-sky}"
  tree-light-off:
    backgroundColor: "{colors.bulb-off}"
  tree-star-off:
    backgroundColor: "{colors.star-off}"
  ornament-ball:
    backgroundColor: "{colors.ornament-red}"
  ornament-star:
    backgroundColor: "{colors.ornament-gold}"
  ornament-bell:
    backgroundColor: "{colors.ornament-gold}"
  ornament-cane:
    backgroundColor: "{colors.ornament-red}"
  ornament-gift:
    backgroundColor: "{colors.ornament-blue}"
  ornament-sock:
    backgroundColor: "{colors.ornament-pink}"
  ornament-snowman:
    backgroundColor: "{colors.surface-sunken}"
  ornament-cookie:
    backgroundColor: "{colors.ornament-brown}"
  ornament-hat:
    backgroundColor: "{colors.ornament-red}"
  ornament-holly:
    backgroundColor: "{colors.tree-leaf}"
  ornament-mitten:
    backgroundColor: "{colors.ornament-purple}"
  ornament-snowflake:
    backgroundColor: "{colors.ornament-blue}"
  divider:
    backgroundColor: "{colors.line}"
  divider-soft:
    backgroundColor: "{colors.line-soft}"
  divider-strong:
    backgroundColor: "{colors.line-strong}"
  paper-grid:
    backgroundColor: "{colors.paper-grid}"
---

# 트꾸하자 디자인 시스템

확정 2026-12-09(사용자). 원본 시안: Design 캔버스 "트꾸하자 화면 5개 시안"(https://claude.ai/artifact/K3cWjBPQSdWgjrosuzB6s3), 저장소 사본 `docs/design/canvas/`. 이 문서는 시각 값(원칙·토큰·컴포넌트 모양·장식 카탈로그)의 원본이고, 컴포넌트 동작 규칙(상태·접근성·반응형 동작)은 `docs/prd/14_디자인시스템.md`가 원본이다.

## Overview

"트꾸"는 "다꾸(다이어리 꾸미기)"에서 왔다. 화면은 **모눈 노트 한 장**이고, 트리·장식·주요 버튼은 그 위에 붙인 **오려 낸 스티커**다. 친구들이 같은 노트에 스티커를 붙인다는 감각이 서비스의 핵심 경험(함께 꾸미기)과 맞닿게 한다.

- 대담함은 한 곳에만 쓴다: 흰 테두리로 오려 낸 스티커. 나머지(종이·글자·패널)는 조용하게 둔다.
- 스티커는 살짝 기울여 붙인다(-14°~+12°). 손으로 붙인 느낌을 주되, 글이 많은 요소(폼·시트)는 기울이지 않는다.
- 웹 우선(PRD-반응형_브레이크포인트): 데스크톱 기준, 태블릿·모바일은 같은 기능을 반응형 배치로.

## Colors

- **Paper (#FBFCF8) + Paper grid (#DCE6EF):** 모든 페이지 바탕. 24px 간격 1px 격자 두 방향(`linear-gradient` 2개). 크림·베이지 계열은 쓰지 않는다.
- **Ink (#1F2A44):** 볼펜 잉크 같은 남색. 본문·제목·테두리. 순수 검정은 쓰지 않는다. 종이 위 대비 13.8:1.
- **Ink soft (#556177):** 설명·보조 문구. 종이 위 6.1:1, 노란 메모 위 5.0:1.
- **Primary (#C9361F):** 빨간 스티커. 화면당 주요 행동 1개(버튼)와 남은 자리 배지에만. 흰 글자 대비 5.2:1.
- **Note (#FFE680):** 포스트잇. 장식 메시지와 안내 배너(시즌 종료 예고 등).
- **Surface (#FFFFFF), Surface sunken (#F3F6F9), Line (#C5D0DC), Line soft (#E3E9F0), Line strong (#9AA8BA):** 패널·입력칸·구분선. 점선 구분선은 Line.
- **트리:** 잎 #1E7A4C(그늘 없는 면 #23885A), 기둥 #8A5A36, 가랜드 #F2B826(1px 점 + 7px 간격 점선).
- **조명:** 켜짐 #FFD84D·#FF7B5C·#7CC8FF를 번갈아, 흐림 3.5px 빛번짐. 꺼짐은 모두 #B7C0CC, 별 #E6DCAE.
- **장식:** 빨강 #E5482F, 금 #F2B826, 하늘 #6FB7E8, 분홍 #F29BB8.
- **친구 색 5개(friend-1~5):** 접속자 아바타·원격 커서·커서 라벨. 참여 순서대로 배정. 모두 Ink 글자와 6.5:1 이상. friend-4·5(#8FD19E, #C9A7F0)는 시안에 없던 4·5번째 참여자용으로 이 문서에서 추가했다.

## Typography

- **Gaegu 700 (손글씨):** 로고, 제목, 주요 버튼, 메시지 메모. "노트에 손으로 쓴 글씨" 역할. 본문에는 쓰지 않는다.
- **IBM Plex Sans KR 400/500/600:** 본문·라벨·입력값·안내. 두 글꼴 모두 Google Fonts(`family=Gaegu:wght@400;700&family=IBM+Plex+Sans+KR:wght@400;500;600`).
- 크기: display(랜딩 헤드라인) `clamp(34px, 5.4vw, 68px)`, headline(입장·안내 제목) `clamp(30px, 3vw, 36px)`, title(시트 제목) 30px, button 23px(작은 버튼 21px), note 22px, body-lg 16~18px, body-md 15px, body-sm 13px, caption 12px.
- 피할 것: 대문자 라벨, 제목 한 단어만 색 바꾸기, 제목 위 작은 장식 라벨. 줄 길이 80자 이하.

## Layout & Spacing

- 기본 단위 4px 배수, 격자 24px. 페이지 좌우 여백 `clamp(20px, 4vw, 48px)`.
- 랜딩: 최대 폭 1040px 안에서 트리(최대 480px) | 문구·버튼(최대 460px) 2열, 좁으면 1열(트리 위). 그 아래 자주 묻는 질문: 가운데 최대 폭 760px, 위 32px·아래 40px 여백, 제목 손글씨 title, 목록은 surface 패널(radius-sm, shadow-panel)에 질문마다 line-soft 구분선, 질문 body-lg 600(터치 높이 44px 이상, 오른쪽 `+`가 열리면 45° 회전), 답 body-md ink-soft. 시즌 종료 후 숨김.
- 폼(입장)·안내: 가운데 1열, 최대 폭 480px(안내 440px). 제출 버튼 영역은 하단에 붙고(sticky) 위에 점선 구분선.
- 트리 꾸미기: 도구 패널(최소 200px) | 트리(최대 540px, 가운데). 좌우·아래 여백 `clamp(12px, 2.4vw, 32px)`(모바일에서도 패널이 화면 끝에 붙지 않게). 좁으면 도구 패널이 트리 아래 하단 바로 이동(`flex-wrap: wrap-reverse`). 접속자 카드는 트리 영역 오른쪽 위.
- 반응형 전환은 미디어 쿼리 대신 `flex-wrap`·`clamp()`·컨테이너 단위를 우선 쓴다(시안 방식). 구현에서 Tailwind 브레이크포인트(`md`=768px, `lg`=1024px)를 써도 PRD-반응형_브레이크포인트 기준과 같아야 한다.
- 트리 영역은 항상 320:400(4:5) 비율. 장식 좌표 0~1은 이 영역 기준(PRD-데이터모델).

## Elevation & Depth

그림자는 세 종류만 쓴다. 모든 그림자 색은 Ink(#1F2A44)의 투명도.

| 이름 | 값 | 쓰는 곳 |
| --- | --- | --- |
| 스티커 칼선 | 흰 테두리 `drop-shadow(±Npx 0 0 #FFF)` + `drop-shadow(0 ±Npx 0 #FFF)` 4방향, 이어서 `drop-shadow(0 6px 6px rgba(31,42,68,.22))`. N: 트리 5px, 장식 2px | 트리, 장식 |
| 스티커 버튼 | `box-shadow: 0 0 0 3px #FFF, 0 4px 10px rgba(31,42,68,.25)` | 주요 버튼, 남은 자리 배지, 아바타(2px) |
| 종이 패널 | `box-shadow: 0 0 0 1px #E3E9F0, 0 10px 28px rgba(31,42,68,.12)` | 도구 패널, 접속자 카드, 장식 카탈로그 |

시트 배경 막: `rgba(31,42,68,.45)`. 메시지 메모: `0 6px 14px rgba(31,42,68,.22)`.

## Shapes

둥글기를 역할마다 다르게 둔다(한 값으로 통일하지 않음).

- 주요 버튼 12px, 보조 버튼·닫기 10px, 입력·선택지·링크 칸 8px, 패널 6px, 커서 라벨 4px, 시트 18px(모바일 하단 시트는 위쪽만).
- 원형: 남은 자리 배지, 아바타, 장식 팔레트 칸.
- 메시지 메모와 안내 배너는 모서리 0(종이 메모).
- 선택된 장식 팔레트 칸: Ink 2px **점선 원**(칼선 표시). 선택 안 됨: 투명 테두리.

## Components

컴포넌트 이름은 PRD-디자인시스템의 컴포넌트와 같다. 동작 규칙은 그 문서를 따른다.

- **Button:** 주요 = 빨간 스티커(Gaegu 23px, 높이 56px, 흰 글자). 보조 = 흰 바탕 + Ink 1.5px 테두리(Plex 15px 600, 높이 52px). 화면당 주요 버튼은 1개.
- **TextField:** 흰 바탕, Ink 1.5px 테두리, 높이 52px, 글자 17px. 아래에 도움말(body-sm, ink-soft)과 글자 수.
- **ChoiceGroup:** 흰 바탕, Line 1.5px 테두리, 높이 52px 이상 라벨 전체가 눌리는 영역, 라디오 강조색 Primary.
- **Banner / Notice:** 노란 메모(#FFE680), 모서리 0, 메모 그림자.
- **TreeCanvas:** 아래 "트리"를 그린다. 조명 켜짐/꺼짐 2상태. 이미지 저장 시 UI·커서 제외(PRD).
- **OrnamentPalette:** 흰 종이 패널 안에 장식 스티커(32px)를 원형 칸(54px)에 늘어놓는다. 칸은 `repeat(auto-fill, minmax(48px, 1fr))`.
- **OrnamentMarker:** 장식 스티커(트리 위 44px, 랜딩 42~46px), 놓을 때 -14°~+12° 사이 무작위 기울기. 본인/타인 시각 차이 없음(PRD: 메뉴로만 구분).
- **메시지 메모:** 장식을 눌렀을 때 노란 메모(폭 140px, 좌우 안쪽 여백 16px, -4°~+3° 기울임). 메시지 Gaegu 22px, 작성자 caption(Ink — 노란 바탕 위 회색 글자는 바래 보여 쓰지 않는다).
- **RemoteCursor:** 친구 색 화살표(흰 1.8px 테두리) + 라벨(친구 색 바탕, Ink 12px 600, 4px 둥글기, 흰 2px 테두리).
- **ParticipantBar:** 흰 종이 패널, 제목 "지금 함께 있는 친구"(caption, ink-soft), 아바타 28px(친구 색 + 이름 첫 글자 Gaegu) + 닉네임, 세로 목록.
- **BottomSheet:** 모바일 = 화면 아래 붙은 흰 시트(위쪽 18px, 손잡이 40×4px). 데스크톱·태블릿 = 가운데 대화상자(최대 440px, 네 모서리 18px).
- **남은 자리 배지:** 빨간 원형 스티커 76px, -8° 기울임, "남은 자리"(12px) + "N명"(Gaegu 24px).
- **SurveyCard, Toast:** 시안 없음. 패널 그림자 + 흰 바탕을 기본으로 하고, 오류 Toast는 Primary 대신 Ink 바탕 + 흰 글자로 구분한다(제안).

### 트리 (확정: 시안 A "오려 낸 스티커")

한 장짜리 트리 실루엣(3단 가지를 곡선으로 이은 하나의 경로), 그늘 쪽 #1E7A4C와 밝은 쪽 #23885A 두 면, 기둥, 금색 점선 가랜드 2줄, 조명 9개, 꼭대기 별(Ink 1.6px 테두리), 전체에 스티커 칼선(5px). SVG 원본: `docs/design/canvas/TreeArt.dc.html`(viewBox 0 0 320 400).

트리 모양 선택 기능은 이번 출시에 넣지 않는다(2026-12-09 사용자 결정, docs/history.md).

### 장식 카탈로그 (OQ-020)

키는 `^[a-z0-9_]{1,32}$`(PRD-데이터모델). 서버 검증 목록과 같아야 한다. SVG 원본: 처음 6종은 `docs/design/canvas/Ornament.dc.html`, 나머지 6종(2026-12-19 추가, 사용자 확정)은 `src/components/Ornament.tsx`(모두 viewBox 0 0 40 40). 흰 몸통·흰 털은 흰 칼선과 섞이지 않게 surface-sunken 또는 흰색 바탕에 line 테두리(1~1.2px)를 둔다.

| 키 | 이름 | 색 |
| --- | --- | --- |
| `ball` | 방울 | ornament-red |
| `star` | 별 | ornament-gold |
| `bell` | 종 | ornament-gold |
| `cane` | 사탕 지팡이 | ornament-red(흰 줄무늬) |
| `gift` | 선물 상자 | ornament-blue(금색 리본) |
| `sock` | 양말 | ornament-pink(흰 목) |
| `snowman` | 눈사람 | surface-sunken(line 테두리, 빨간 목도리) |
| `cookie` | 진저브레드 | ornament-brown(흰 아이싱) |
| `hat` | 산타 모자 | ornament-red(흰 털, line 테두리) |
| `holly` | 호랑가시나무 | tree-leaf 잎 + ornament-red 열매 |
| `mitten` | 벙어리장갑 | ornament-purple(흰 손목) |
| `snowflake` | 눈꽃 | ornament-blue 선 |

## Do's and Don'ts

- Do: 바탕은 항상 모눈 종이. 스티커(트리·장식·주요 버튼·배지)에는 흰 칼선.
- Do: 주요 버튼은 화면당 하나, 빨간 스티커. 나머지는 흰 바탕 + Ink 테두리.
- Do: 터치 영역 44px 이상, 글자 대비 4.5:1 이상(이 문서의 모든 글자 조합은 계산상 통과).
- Don't: 이모지 아이콘, 그라데이션 배경, 모든 요소에 같은 둥글기·같은 회색 그림자, 대문자 라벨, `→` 붙은 버튼 문구.
- Don't: 타인의 장식에 옮기기·지우기 조작을 그리지 않는다(PRD 원칙 3).
- Don't: 글이 많은 요소(폼·시트·안내문)를 기울이지 않는다.
