import { expect, type Browser, type Page } from "@playwright/test";
import type { SeededRoom } from "./supabase";

// 트리 화면(SCR-003)이 서버 조회를 마친 상태. 조회 중에는 main에 aria-busy=true가 붙는다
export const treeReady = (page: Page) => page.locator('main[aria-busy="false"] section[aria-label="트리"]');

// 시드한 참여자 i의 재입장 링크로 들어간다(입장 화면을 거쳐 이 브라우저 세션이 그 참여자로 연결된다)
export async function enter(page: Page, room: SeededRoom, i = 0) {
  await page.goto(`/t/${room.code}#k=${room.tokens[i]}`);
  await page.getByRole("button", { name: "나로 들어가기" }).click();
  await expect(treeReady(page)).toBeVisible();
}

export async function newPage(browser: Browser) {
  const ctx = await browser.newContext();
  return ctx.newPage();
}

export const canvas = (page: Page) => page.getByRole("button", { name: /^트리에 .+ 달기$/ });
export const markers = (page: Page) => page.locator("[data-ornament]");
export const marker = (page: Page, id: string) => page.locator(`[data-ornament="${id}"]`);
// 방 채널 구독이 끝나 접속자 막대가 보이는 상태
export const live = (page: Page) => page.getByRole("group", { name: "지금 함께 있는 친구" });

export async function tapTree(page: Page, x: number, y: number) {
  const box = (await canvas(page).boundingBox())!;
  await canvas(page).click({ position: { x: box.width * x, y: box.height * y } });
}
