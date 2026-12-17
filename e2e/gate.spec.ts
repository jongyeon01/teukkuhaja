import { expect, test } from "@playwright/test";
import { seedRoom } from "./helpers/supabase";

const IN_SEASON = new Date("2026-12-21T12:00:00+09:00");
const GATE_RPC = "**/rest/v1/rpc/get_room_gate";

test("TC-GATE-001-01·02 정원 마감: 안내만, 응답에 방 내용 없음, 새 트리 → /new", async ({ page }) => {
  const room = await seedRoom(5);
  try {
    // 응답 본문 읽기는 비동기라 promise를 모아 두고 검사 전에 모두 기다린다(수집 전 검사로 헛통과 방지)
    const bodies: Promise<string>[] = [];
    page.on("response", (r) => {
      bodies.push(r.text().catch(() => ""));
    });
    const gate = page.waitForResponse((r) => r.url().includes("/rpc/get_room_gate"));
    await page.clock.setFixedTime(IN_SEASON);
    await page.goto(`/t/${room.code}`);
    expect(await (await gate).text()).toContain('"full"');
    await expect(page.getByRole("heading", { name: "이 트리는 자리가 다 찼어요" })).toBeVisible();
    await expect(page.getByText("한 트리에는 5명까지 함께할 수 있어요.", { exact: false })).toBeVisible();
    const all = (await Promise.all(bodies)).join("\n");
    expect(all).toContain('"full"');
    for (const nick of room.nicknames) expect(all).not.toContain(nick);

    await page.getByRole("link", { name: "새 트리 만들기" }).click();
    await expect(page).toHaveURL(/\/new$/);
  } finally {
    await room.cleanup();
  }
});

test("TC-GATE-002-01·TC-PURGE-001-03 시즌 종료 후: 존재·비존재(일괄 삭제 뒤) 코드 모두 종료 안내, 게이트 요청 0건", async ({ page }) => {
  const room = await seedRoom(1);
  try {
    let gateRequests = 0;
    page.on("request", (r) => {
      if (r.url().includes("/rpc/get_room_gate")) gateRequests++;
    });
    await page.clock.setFixedTime(new Date("2027-02-01T00:00:00+09:00"));
    for (const code of [room.code, "zzzzzzzzzzzz"]) {
      await page.goto(`/t/${code}`);
      await expect(page.getByRole("heading", { name: "올해 트리 시즌이 끝났어요. 함께해 줘서 고마워요!" })).toBeVisible();
      await expect(page.getByRole("link", { name: "새 트리 만들기" })).toHaveCount(0);
    }
    expect(gateRequests).toBe(0);
  } finally {
    await room.cleanup();
  }
});

test("TC-GATE-003-01 없는 코드: 안내 + 새 트리", async ({ page }) => {
  await page.clock.setFixedTime(IN_SEASON);
  await page.goto("/t/zzzzzzzzzzzz");
  await expect(page.getByRole("heading", { name: "트리를 찾을 수 없어요. 링크를 다시 확인해 주세요." })).toBeVisible();
  await expect(page.getByRole("link", { name: "새 트리 만들기" })).toBeVisible();
});

test("TC-GATE-003-02 게이트 조회 실패 → 재시도로 재판정", async ({ page }) => {
  // 개발 모드 StrictMode는 effect를 두 번 실행해 요청이 2건 나갈 수 있어, 횟수 대신 "실패 중" 스위치로 제어한다
  let failing = true;
  await page.route(GATE_RPC, (route) => (failing ? route.fulfill({ status: 500, body: "{}" }) : route.continue()));
  await page.clock.setFixedTime(IN_SEASON);
  await page.goto("/t/zzzzzzzzzzzz");
  // Next 라우트 안내 영역(#__next-route-announcer__)도 role=alert라 문구로 좁힌다
  const failure = page.getByRole("alert").filter({ hasText: "트리 정보를 불러오지 못했어요." });
  await expect(failure).toBeVisible();

  failing = false;
  await page.getByRole("button", { name: "다시 시도" }).click();
  await expect(page.getByRole("heading", { name: "트리를 찾을 수 없어요. 링크를 다시 확인해 주세요." })).toBeVisible();
  await expect(failure).toHaveCount(0);
});
