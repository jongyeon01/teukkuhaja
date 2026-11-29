# 트꾸하자

링크 하나로 친구 최대 5명이 로그인 없이 같은 크리스마스 트리를 실시간으로 꾸미는 웹 서비스.
Next.js + Supabase(익명 인증·RLS·Realtime) + Cloudflare Workers. 기획은 make-plan(개편판)으로 처음부터 다시 진행 중(2026-11-29).

## 개발 명령어

배포 대상은 Cloudflare Workers(vinext). `next dev`/`next build` 스크립트는 남아 있지만 배포 경로는 vinext 명령이다.

- 개발 서버: `npm run dev:vinext` (Vite, 포트 3001)
- 빌드: `npm run build:vinext`
- 배포: `npm run deploy:vinext`
- 린트: `npm run lint`
- 테스트: 미정 (기획 재수립 후 기입)
