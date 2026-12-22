import { devices, expect, test } from "@playwright/test";

// 휴대폰은 모든 화면 대신 PC·태블릿 안내를 본다(src/proxy.ts, 사용자 결정 2026-12-22)
const TITLE = "PC에서 만나요";
const NARROW = "창을 조금 더 넓혀 주세요";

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
      // 휴대폰 화면도 768px 미만이지만 /pc에는 너비 안내를 넣지 않았다
      await expect(page.getByRole("heading", { name: NARROW })).toHaveCount(0);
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

// PC·태블릿은 최소 지원 너비(Tailwind md, 768px)보다 좁으면 창을 넓혀 달라는 안내로 덮는다(NarrowScreenNotice)
test.describe("좁은 화면", () => {
  for (const path of ["/", "/new", "/t/ABCD-EFGH"]) {
    test(`767px에서 ${path}는 너비 안내를 보여 주고 768px에서는 보이지 않는다`, async ({ page }) => {
      await page.setViewportSize({ width: 767, height: 900 });
      await page.goto(path);
      await expect(page.getByRole("heading", { name: NARROW })).toBeVisible();
      await page.setViewportSize({ width: 768, height: 900 });
      await expect(page.getByRole("heading", { name: NARROW })).toBeHidden();
    });
  }

  test("창을 넓히면 새로고침 없이 안내가 사라지고 원래 화면을 쓸 수 있다", async ({ page }) => {
    await page.setViewportSize({ width: 600, height: 900 });
    await page.goto("/");
    await expect(page.getByRole("heading", { name: NARROW })).toBeVisible();
    await page.evaluate(() => ((window as unknown as { __same: boolean }).__same = true));
    await page.setViewportSize({ width: 1280, height: 900 });
    await expect(page.getByRole("heading", { name: NARROW })).toBeHidden();
    expect(await page.evaluate(() => (window as unknown as { __same?: boolean }).__same)).toBe(true);
    await page.getByRole("link", { name: "우리 트리 만들기" }).click();
    await expect(page).toHaveURL(/\/new$/);
  });

  test("처리방침은 좁은 화면에서도 막지 않는다", async ({ page }) => {
    await page.setViewportSize({ width: 400, height: 800 });
    await page.goto("/privacy");
    await expect(page.getByRole("heading", { name: NARROW })).toHaveCount(0);
  });
});
