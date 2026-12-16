import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://localhost:3001";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  use: { baseURL, trace: "on-first-retry" },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    // 트리 이미지 생성(SVG→canvas)은 엔진마다 동작이 달라 iPhone Safari 엔진에서도 돌린다(@webkit 태그 테스트만)
    { name: "webkit", use: { ...devices["Desktop Safari"] }, testMatch: /share\.spec\.ts/, grep: /@webkit/ },
  ],
  webServer: {
    command: "npm run dev:vinext",
    url: baseURL,
    reuseExistingServer: !process.env.CI,
  },
});
