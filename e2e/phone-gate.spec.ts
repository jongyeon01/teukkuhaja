import { devices, expect, test } from "@playwright/test";

// 휴대폰은 모든 화면 대신 PC·태블릿 안내를 본다(src/proxy.ts, 사용자 결정 2026-12-22)
const TITLE = "PC에서 만나요";

test.describe("휴대폰", () => {
  // 기기 설정 전체를 쓰면 defaultBrowserType 키 때문에 describe 안에서 쓸 수 없어 필요한 값만 고른다
  const { userAgent, viewport, deviceScaleFactor, isMobile, hasTouch } = devices["iPhone 13"];
  test.use({ userAgent, viewport, deviceScaleFactor, isMobile, hasTouch });

  for (const [path, shown] of [
    ["/", ""],
    ["/new", "/new"],
    ["/t/ABCD-EFGH", "/t/ABCD-EFGH"],
  ] as const) {
    test(`${path}는 안내 페이지와 현재 주소를 보여 준다`, async ({ page, baseURL }) => {
      await page.goto(path);
      await expect(page.getByRole("heading", { name: TITLE })).toBeVisible();
      await expect(page.getByText(new URL(baseURL!).host + shown, { exact: true })).toBeVisible();
      await expect(page).toHaveURL(new RegExp(`${path}$`));
    });
  }

  test("처리방침은 막지 않는다", async ({ page }) => {
    await page.goto("/privacy");
    await expect(page.getByRole("heading", { name: TITLE })).toHaveCount(0);
  });
});

test.describe("태블릿·PC", () => {
  test("iPad 카카오톡 인앱은 원래 화면이다", async ({ browser }) => {
    const ctx = await browser.newContext({
      ...devices["iPad (gen 7)"],
      userAgent:
        "Mozilla/5.0 (iPad; CPU OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 KAKAOTALK 10.9.0",
    });
    const page = await ctx.newPage();
    await page.goto("/");
    await expect(page.getByRole("link", { name: "우리 트리 만들기" })).toBeVisible();
    await ctx.close();
  });

  test("데스크톱은 원래 화면이다", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: TITLE })).toHaveCount(0);
  });
});
