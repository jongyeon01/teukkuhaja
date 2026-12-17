import { expect, test, type Page } from "@playwright/test";
import { backdateOrnaments, browserUserId, cleanupUsers, rpcAsBrowser, seedRoom, setLaunchedAt, surveyResponses } from "./helpers/supabase";
import { enter, markers } from "./helpers/tree";

// 사용 후 설문(REQ-TREE-010, BR-013·017). 카드 표시는 출시 시각 읽기를 모킹해 확인하고,
// 실제 DB 출시 시각은 제출 테스트에서만 잠깐 바꾼다(다른 테스트 화면에 카드가 뜨는 시간을 줄이려고)
const card = (page: Page) => page.getByRole("form", { name: "잠깐! 오늘 어땠나요?" });
const created: (string | null)[] = [];
test.afterEach(async ({ context }) => {
  for (const p of context.pages()) created.push(await browserUserId(p).catch(() => null));
  await cleanupUsers(created.splice(0));
});

async function mockLaunched(page: Page, at: Date | null) {
  await page.route("**/rest/v1/app_settings*", (r) =>
    r.fulfill({ contentType: "application/json", body: JSON.stringify({ launched_at: at?.toISOString() ?? null }) }),
  );
}
const hourAgo = () => new Date(Date.now() - 3_600_000);
async function placeMine(room: Awaited<ReturnType<typeof seedRoom>>, i = 0) {
  await room.clients[i].rpc("place_ornament", { p_code: room.code, p_kind: "ball", p_x: 0.5, p_y: 0.5, p_message: null });
}
async function answerAll(page: Page) {
  for (const q of ["같이 있는 느낌이 들었나요?", "친구들의 커서가 도움이 됐나요?", "트꾸하자가 마음에 들었나요?", "친구들과 함께 꾸미는 게 즐거웠나요?"])
    await card(page).getByRole("group", { name: q }).getByText("그렇다", { exact: true }).click();
}

test("TC-TREE-010-01 첫 장식 3분 뒤(머무는 중에도) 카드 표시, 나중에 뒤 저장해도 이번 방문엔 다시 안 뜸", async ({ page }) => {
  const room = await seedRoom(1);
  try {
    await mockLaunched(page, hourAgo());
    await placeMine(room);
    // 2분 55초 전에 놓은 것으로 바꾼다: 들어간 뒤 약 5초 지나야 3분이 된다
    await backdateOrnaments(room.code, 175_000);
    await enter(page, room);
    await expect(markers(page)).toHaveCount(1);
    await expect(card(page)).toHaveCount(0);
    await expect(card(page)).toBeVisible({ timeout: 12_000 });
    await card(page).getByRole("button", { name: "나중에" }).click();
    await expect(card(page)).toHaveCount(0);
    // ② 저장 성공이 와도 같은 방문에서는 다시 띄우지 않는다
    await page.getByRole("button", { name: "저장·공유" }).click();
    const save = page.getByRole("dialog", { name: "저장·공유" }).getByRole("button", { name: "트리 이미지 저장" });
    await expect(save).toBeEnabled();
    await Promise.all([page.waitForEvent("download"), save.click()]);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(500);
    await expect(card(page)).toHaveCount(0);
  } finally {
    await room.cleanup();
  }
});

test("TC-TREE-010-01b 장식 전이라도 이미지 저장에 성공하면 카드 표시", async ({ page }) => {
  const room = await seedRoom(1);
  try {
    await mockLaunched(page, hourAgo());
    await enter(page, room);
    await page.getByRole("button", { name: "저장·공유" }).click();
    const save = page.getByRole("dialog", { name: "저장·공유" }).getByRole("button", { name: "트리 이미지 저장" });
    await expect(save).toBeEnabled();
    await Promise.all([page.waitForEvent("download"), save.click()]);
    await page.keyboard.press("Escape");
    await expect(card(page)).toBeVisible();
  } finally {
    await room.cleanup();
  }
});

test("TC-TREE-010-04 나중에 → 재입장 → 나중에 → 재입장: 두 번째까지 표시, 세 번째는 없음", async ({ page }) => {
  const room = await seedRoom(1);
  try {
    await mockLaunched(page, hourAgo());
    await placeMine(room);
    await backdateOrnaments(room.code, 600_000);
    await enter(page, room);
    for (let i = 0; i < 2; i++) {
      await expect(card(page)).toBeVisible();
      await card(page).getByRole("button", { name: "나중에" }).click();
      await page.reload();
      await expect(markers(page)).toHaveCount(1);
    }
    await page.waitForTimeout(1500);
    await expect(card(page)).toHaveCount(0);
  } finally {
    await room.cleanup();
  }
});

// 실제 DB 출시 시각에 기대는 테스트는 한 워커에서 차례로 돌린다(010-03이 잠깐 설정하는 값을 010-02가 보지 않게)
test.describe("실제 출시 시각이 필요한 제출", () => {
  test.describe.configure({ mode: "serial" });

  test("TC-TREE-010-02 출시 전·설문 종료 후에는 카드 없음, 직접 호출은 ERR-SURVEY-001", async ({ page }) => {
    const room = await seedRoom(1);
    try {
      await placeMine(room);
      await backdateOrnaments(room.code, 600_000);
      // 출시 전(launched_at 없음): 화면은 모킹, 서버 판정은 실제 DB 값(null)으로 본다
      await mockLaunched(page, null);
      await enter(page, room);
      await page.waitForTimeout(1500);
      await expect(card(page)).toHaveCount(0);
      const [r] = await rpcAsBrowser(page, "submit_survey", { p_code: room.code, p_q1: 4, p_q2: 4, p_q3: 4, p_q4: 4 });
      expect(r.body?.message).toBe("ERR-SURVEY-001");

      // 설문 종료 시각 이후(기기 시계): 세션을 만든 뒤 시계를 옮긴다(Turnstile 200100 회피)
      await page.unroute("**/rest/v1/app_settings*");
      await mockLaunched(page, hourAgo());
      await page.clock.setFixedTime(new Date("2027-01-01T00:00:01+09:00"));
      await page.reload();
      await expect(markers(page)).toHaveCount(1);
      await page.waitForTimeout(1500);
      await expect(card(page)).toHaveCount(0);
    } finally {
      await room.cleanup();
    }
  });

  test("TC-TREE-010-03·05 응답: room_id와 값만 저장, 다시 안 뜸, 같은 브라우저 재제출은 ERR-SURVEY-002", async ({ page }) => {
    const room = await seedRoom(1);
    await setLaunchedAt(hourAgo());
    try {
      await placeMine(room);
      await backdateOrnaments(room.code, 600_000);
      await enter(page, room);
      await expect(card(page)).toBeVisible();
      await expect(card(page).getByRole("button", { name: "보내기" })).toBeDisabled();
      await answerAll(page);
      await card(page).getByRole("button", { name: "보내기" }).click();
      await expect(page.getByRole("status").filter({ hasText: "고마워요!" })).toBeVisible();
      await expect(card(page)).toHaveCount(0);
      const rows = await surveyResponses(room.code);
      expect(rows).toHaveLength(1);
      // 응답 행에는 방 id와 값만 있다(누가·언제 답했는지 열이 없음)
      expect(Object.keys(rows[0]).sort()).toEqual(["id", "q1", "q2", "q3", "q4", "room_id"].sort());
      expect([rows[0].q1, rows[0].q2, rows[0].q3, rows[0].q4]).toEqual([4, 4, 4, 4]);

      await page.reload();
      await expect(markers(page)).toHaveCount(1);
      await page.waitForTimeout(1500);
      await expect(card(page)).toHaveCount(0);
      const [r] = await rpcAsBrowser(page, "submit_survey", { p_code: room.code, p_q1: 1, p_q2: 1, p_q3: 1, p_q4: 1 });
      expect(r.body?.message).toBe("ERR-SURVEY-002");
      expect(await surveyResponses(room.code)).toHaveLength(1);
    } finally {
      await setLaunchedAt(null);
      await room.cleanup();
    }
  });
});
