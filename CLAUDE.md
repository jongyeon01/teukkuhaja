# 트꾸하자

링크 하나로 친구 최대 5명이 로그인 없이 같은 크리스마스 트리를 실시간으로 꾸미는 웹 서비스.
Next.js + Supabase(익명 인증·RLS·Realtime) + Cloudflare Workers. 기획 완료: `docs/PLAN.md`(Approved v1.5.1), `docs/prd/`(Approved 2026-12-08, 이후 부분 수정은 docs/history.md). 구현 시 `docs/prd/01_공통규약.md`부터 읽고, 화면의 시각 값은 `DESIGN.md`를 따른다. 출시 목표 2026-12-21, 일정은 `docs/schedule.md`.

## 개발 명령어

배포 대상은 Cloudflare Workers(vinext). `next dev`/`next build` 스크립트는 남아 있지만 배포 경로는 vinext 명령이다.

- 개발 서버: `npm run dev:vinext` (Vite, 포트 3001)
- 빌드: `npm run build:vinext`
- 배포: `npm run deploy:vinext` (`cf deploy`; 빌드 포함, 먼저 `npx cf auth login`. `.env.local`이 운영 값이고 `NEXT_PUBLIC_*`는 공개 번들에 실리므로 Turnstile은 사이트 키만 둔다)
- 운영 DB 스키마: `supabase/migrations/`를 운영 프로젝트에 적용해야 한다(배포만으로는 안 들어간다)
- 린트: `npm run lint`
- 단위 테스트: `npm test` (Vitest, `src/**/*.test.ts`)
- DB 테스트: `npm run test:db` (pgTAP, `supabase/tests/`; Docker 실행 + `npx supabase start` 필요)
- E2E: `npm run test:e2e` (Playwright, `e2e/`; Docker 실행 + `npx supabase start` + 인터넷(Turnstile·gtag.js) 필요, 개발 서버 자동 실행(이미 켜 둔 서버를 재사용하면 분석 ID env가 빠지니 끄고 실행), 첫 실행 전 `npx playwright install chromium webkit`)
