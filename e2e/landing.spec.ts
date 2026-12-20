import { expect, test } from "@playwright/test";

const START = "우리 트리 만들기";
const NOTICE = "1월 31일이 지나면 트리가 사라져요. 이미지로 저장해 두세요.";
const ENDED = "올해 트리 시즌이 끝났어요. 함께해 줘서 고마워요!";

test("TC-LAND-001-01 시즌 중 시작 버튼 → /new", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-21T12:00:00+09:00"));
  await page.goto("/");
  await page.getByRole("link", { name: START }).click();
  await expect(page).toHaveURL(/\/new$/);
});

test("TC-LAND-001-02 시즌 종료 후 시작 버튼 없음, 종료 안내", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2027-02-01T00:00:00+09:00"));
  await page.goto("/");
  await expect(page.getByText(ENDED)).toBeVisible();
  await expect(page.getByRole("link", { name: START })).toHaveCount(0);
});

test("TC-LAND-002-01 예고 배너는 01-24 00:00 KST부터", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2027-01-23T23:59:00+09:00"));
  await page.goto("/");
  await expect(page.getByRole("link", { name: START })).toBeVisible();
  await expect(page.getByText(NOTICE)).toHaveCount(0);

  await page.clock.setFixedTime(new Date("2027-01-24T00:00:00+09:00"));
  await page.reload();
  await expect(page.getByRole("status")).toHaveText(NOTICE);
});

test("TC-LAND-003-01 자주 묻는 질문: 질문을 누르면 답이 펼쳐진다", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-21T12:00:00+09:00"));
  await page.goto("/");
  const faq = page.getByRole("region", { name: "자주 묻는 질문" });
  const answer = faq.getByText("트리 하나에 최대 5명이에요.", { exact: false });
  await expect(answer).toBeHidden();
  await faq.getByText("몇 명까지 함께 꾸밀 수 있나요?").click();
  await expect(answer).toBeVisible();
});

test("TC-LAND-003-02 시즌 종료 후 자주 묻는 질문 없음", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2027-02-01T00:00:00+09:00"));
  await page.goto("/");
  await expect(page.getByText(ENDED)).toBeVisible();
  await expect(page.getByRole("region", { name: "자주 묻는 질문" })).toHaveCount(0);
});
