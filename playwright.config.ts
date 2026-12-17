import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://localhost:3001";

// 분석 동의는 기본 "거절"로 시작한다. 배너가 화면 아래를 차지하지 않고, 실제 측정 ID로 운영 GA4에 기록이 가지 않게 한다.
// 첫 방문(배너)을 보는 e2e/measure.spec.ts만 test.use({ storageState: …})로 비운다
const consentDenied = {
  cookies: [],
  origins: [{ origin: baseURL, localStorage: [{ name: "tk:consent", value: "denied" }] }],
};

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  use: { baseURL, trace: "on-first-retry", storageState: consentDenied },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    // 트리 이미지 생성(SVG→canvas)은 엔진마다 동작이 달라 iPhone Safari 엔진에서도 돌린다(@webkit 태그 테스트만)
    { name: "webkit", use: { ...devices["Desktop Safari"] }, testMatch: /share\.spec\.ts/, grep: /@webkit/ },
  ],
  webServer: {
    command: "npm run dev:vinext",
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    // 실제 측정 ID로 태그 구성을 검증한다(REQ-MEAS-003 TC-MEAS-003-01). 수집 요청은 measure.spec이 가로채 Google로 보내지 않는다.
    // process.env가 .env 파일보다 우선한다(vinext config/dotenv.js). 이미 켜 둔 개발 서버를 재사용하면 이 값이 빠진다
    env: { NEXT_PUBLIC_GA_MEASUREMENT_ID: "G-EGP32KRG6R", NEXT_PUBLIC_CLARITY_PROJECT_ID: "zp90ttvytf" },
  },
});
