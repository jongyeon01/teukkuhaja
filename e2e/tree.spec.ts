import { expect, test, type Page } from "@playwright/test";
import {
  browserUserId,
  cleanupUsers,
  deleteOrnamentAsAdmin,
  roomState,
  rpcAsBrowser,
  seedRoom,
  type SeededRoom,
} from "./helpers/supabase";
import { canvas, enter, marker, markers, newPage, onTop, tapTree, treeReady } from "./helpers/tree";

// SCR-003 트리 꾸미기. 다른 참여자 화면에 실시간으로 반영되는지는 2-5(Realtime)에서 본다.
// 여기서는 내 화면과 서버(DB) 상태, 그리고 다른 참여자가 새로 열었을 때의 화면을 확인한다.

const COPY = {
  cap: "장식은 한 사람당 20개까지 달 수 있어요. 하나를 지우면 다시 달 수 있어요.",
  rate: "너무 빨라요! 잠시 후 다시 해 주세요.",
  tooLong: "메시지는 100자까지 쓸 수 있어요.",
  banned: "쓸 수 없는 말이 들어 있어요. 다른 말로 바꿔 주세요.",
  gone: "이미 지워진 장식이에요.",
  authLost: "이 기기의 참여 정보가 바뀌었어요. 내 재입장 링크로 다시 들어와 주세요.",
  reentryInfo: "이 링크는 나만 쓰는 링크예요.",
  regenerated: "새 링크를 만들었어요. 예전 링크는 이제 쓸 수 없어요.",
  reentryBad: "링크가 바뀌었거나 잘못됐어요.",
  notice: "1월 31일이 지나면 트리가 사라져요. 이미지로 저장해 두세요.",
  ended: "올해 트리 시즌이 끝났어요. 함께해 줘서 고마워요!",
  loadFail: "트리 정보를 불러오지 못했어요.",
};

const created: (string | null)[] = [];
test.afterEach(async ({ context }) => {
  for (const p of context.pages()) created.push(await browserUserId(p).catch(() => null));
  await cleanupUsers(created.splice(0));
});

const memo = (page: Page) => page.getByRole("group", { name: "장식 메모" });
const toast = (page: Page, text: string) => page.getByRole("status").filter({ hasText: text });
async function place(client: SeededRoom["clients"][number], code: string, x: number, y: number, message: string | null = null) {
  const { data, error } = await client.rpc("place_ornament", { p_code: code, p_kind: "ball", p_x: x, p_y: y, p_message: message });
  if (error) throw error;
  return data.id as string;
}
// 고정 1분 창(rate_limit date_bin)의 경계를 넘으면 호출이 두 창으로 나뉜다. 창 앞부분에서 시작한다
async function waitWindowStart() {
  const s = new Date().getSeconds();
  if (s > 35) await new Promise((r) => setTimeout(r, (61 - s) * 1000));
}

test("TC-TREE-001-01 장식 3·숨김 1·조명 켜짐 → 장식 2·조명 켜짐", async ({ page }) => {
  const room = await seedRoom(2);
  try {
    const ids = [
      await place(room.clients[1], room.code, 0.4, 0.5),
      await place(room.clients[1], room.code, 0.5, 0.6),
      await place(room.clients[0], room.code, 0.6, 0.7),
    ];
    await room.clients[0].rpc("set_hidden", { p_ornament_id: ids[0], p_hidden: true });
    await room.clients[0].rpc("toggle_lights", { p_code: room.code, p_on: true });
    await enter(page, room);
    await expect(markers(page)).toHaveCount(2);
    await expect(marker(page, ids[0])).toHaveCount(0);
    await expect(page.getByRole("img", { name: "조명이 켜진 크리스마스 트리" })).toBeVisible();
    await expect(page.getByRole("button", { name: "불 끄기" })).toBeVisible();
    await expect(page.getByText("숨긴 장식 1개 · 다시 보기")).toBeVisible();
  } finally {
    await room.cleanup();
  }
});

test("TC-TREE-001-02 참여한 브라우저로 다시 열면 입장 화면 없이 트리, 수 불변", async ({ page }) => {
  const room = await seedRoom(1);
  try {
    await enter(page, room);
    await page.goto(`/t/${room.code}`);
    await expect(treeReady(page)).toBeVisible();
    await expect(page.getByRole("button", { name: "참여하기" })).toHaveCount(0);
    expect((await roomState(room.code)).participants).toHaveLength(1);
  } finally {
    await room.cleanup();
  }
});

test("TC-TREE-001-04 만든 직후 첫 진입만 재입장 링크 패널이 열린다", async ({ page }) => {
  await page.goto("/new");
  await page.getByLabel("닉네임").fill(`첫${String(Math.random()).slice(2, 6)}`);
  await page.getByLabel("네, 만 14세 이상이에요").check();
  await page.getByRole("button", { name: "트리 만들기" }).click();
  const panel = page.getByRole("dialog", { name: "내 재입장 링크" });
  await expect(panel).toBeVisible();
  await expect(panel.getByText(COPY.reentryInfo)).toBeVisible();
  await page.reload();
  await expect(treeReady(page)).toBeVisible();
  await expect(panel).toHaveCount(0);
});

test("도구 패널 사용 방법: 처음엔 펼쳐 있고, 접은 상태는 다시 열어도 유지된다", async ({ page }) => {
  const room = await seedRoom(1);
  try {
    await enter(page, room);
    const toggle = page.getByRole("button", { name: "사용 방법" });
    const guide = page.locator("#room-guide");
    const hint = page.getByText("장식을 고르고 트리를 눌러 달아요.");
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(guide.getByText("내 장식은 끌어서 옮기고, 눌러서 고쳐요.")).toBeVisible();
    // 펼친 동안 1번 안내만 보이고 기본 안내 줄은 비어 있다
    await expect(hint).toHaveCount(1);

    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(guide).toHaveCount(0);
    await expect(hint).toBeVisible();

    await page.reload();
    await expect(treeReady(page)).toBeVisible();
    await expect(page.getByRole("button", { name: "사용 방법" })).toHaveAttribute("aria-expanded", "false");
    await expect(page.locator("#room-guide")).toHaveCount(0);
  } finally {
    await room.cleanup();
  }
});

test("TC-TREE-001-05 초기 조회 실패·오프라인 → 안내와 재시도, 빈 트리를 보여 주지 않음", async ({ page }) => {
  const room = await seedRoom(1);
  try {
    await enter(page, room);
    await page.route("**/rest/v1/ornaments*", (r) => r.fulfill({ status: 500, body: "{}" }));
    await page.reload();
    await expect(page.getByRole("alert").filter({ hasText: COPY.loadFail })).toBeVisible();
    await expect(page.getByRole("img", { name: /크리스마스 트리/ })).toHaveCount(0);

    await page.unroute("**/rest/v1/ornaments*");
    await page.route("**/rest/v1/ornaments*", (r) => r.abort("internetdisconnected"));
    await page.getByRole("button", { name: "다시 시도" }).click();
    // 읽기(GET)는 postgrest-js가 1·2·4초 간격으로 3번 다시 시도한 뒤 실패를 돌려준다(@supabase/postgrest-js 2.120.1 DEFAULT_MAX_RETRIES)
    await expect(page.getByRole("alert").filter({ hasText: "인터넷 연결을 확인해 주세요." })).toBeVisible({ timeout: 15_000 });

    await page.unroute("**/rest/v1/ornaments*");
    await page.getByRole("button", { name: "다시 시도" }).click();
    await expect(treeReady(page)).toBeVisible();
  } finally {
    await room.cleanup();
  }
});

// 팔레트(클라이언트 ORNAMENT_KINDS)와 서버 허용 목록이 어긋나면 그 종류에서 ERR-TREE-006으로 실패한다
test("장식 카탈로그 12종을 팔레트에서 모두 달 수 있다", async ({ page }) => {
  const names = ["방울", "별", "종", "사탕 지팡이", "선물 상자", "양말", "눈사람", "진저브레드", "산타 모자", "호랑가시나무", "벙어리장갑", "눈꽃"];
  const room = await seedRoom(1);
  try {
    await enter(page, room);
    await expect(page.getByRole("group", { name: "장식 고르기" }).getByRole("button")).toHaveCount(names.length);
    for (const [i, name] of names.entries()) {
      await page.getByRole("button", { name, exact: true }).click();
      await tapTree(page, 0.3 + (i % 4) * 0.12, 0.35 + Math.floor(i / 4) * 0.15);
      const sheet = page.getByRole("dialog", { name: `${name} 달기` });
      await sheet.getByRole("button", { name: "달기" }).click();
      await expect(sheet).toBeHidden();
      await expect(markers(page)).toHaveCount(i + 1);
    }
    await expect.poll(async () => (await roomState(room.code)).ornaments.length).toBe(names.length);
    expect(new Set((await roomState(room.code)).ornaments.map((o) => o.kind)).size).toBe(names.length);
  } finally {
    await room.cleanup();
  }
});

test("TC-TREE-002-01 고르고 탭해서 놓기 → 서버에 같은 위치로 저장", async ({ page }) => {
  const room = await seedRoom(1);
  try {
    await enter(page, room);
    await page.getByRole("button", { name: "별", exact: true }).click();
    await tapTree(page, 0.5, 0.45);
    const sheet = page.getByRole("dialog", { name: "별 달기" });
    await expect(sheet).toBeVisible();
    await sheet.getByRole("button", { name: "메리 크리스마스!" }).click();
    await expect(sheet.getByLabel("마음을 적어 주세요 (선택, 100자까지)")).toHaveValue("메리 크리스마스!");
    await sheet.getByRole("button", { name: "달기" }).click();
    await expect(markers(page)).toHaveCount(1);
    await expect.poll(async () => (await roomState(room.code)).ornaments.length).toBe(1);
    const [o] = (await roomState(room.code)).ornaments;
    expect(o.kind).toBe("star");
    expect(o.x).toBeCloseTo(0.5, 2);
    expect(o.y).toBeCloseTo(0.45, 2);
    expect(o.message).toBe("메리 크리스마스!");
    await expect(marker(page, o.id)).toBeVisible();
  } finally {
    await room.cleanup();
  }
});

test("TC-TREE-002-02 20개 보유 후 놓기 → 상한 안내, 되돌림", async ({ page }) => {
  const room = await seedRoom(1);
  try {
    for (let i = 0; i < 20; i++) await place(room.clients[0], room.code, 0.3 + (i % 5) * 0.1, 0.4 + Math.floor(i / 5) * 0.1);
    await enter(page, room);
    await expect(markers(page)).toHaveCount(20);
    await tapTree(page, 0.5, 0.15);
    await page.getByRole("dialog").getByRole("button", { name: "달기" }).click();
    await expect(toast(page, COPY.cap)).toBeVisible();
    await expect(markers(page)).toHaveCount(20);
    expect((await roomState(room.code)).ornaments).toHaveLength(20);
  } finally {
    await room.cleanup();
  }
});

test("TC-TREE-002-03 1분 61번째 쓰기 → 빈도 안내, 되돌림", async ({ page }) => {
  // waitWindowStart가 최대 25초 기다린다
  test.setTimeout(60_000);
  const room = await seedRoom(1);
  try {
    const id = await place(room.clients[0], room.code, 0.5, 0.5);
    await enter(page, room);
    await waitWindowStart();
    const res = await rpcAsBrowser(page, "update_ornament", { p_ornament_id: id, p_x: 0.5, p_y: 0.5, p_message: null }, 60);
    expect(res.every((r) => r.status === 200)).toBe(true);
    await tapTree(page, 0.5, 0.15);
    await page.getByRole("dialog").getByRole("button", { name: "달기" }).click();
    await expect(toast(page, COPY.rate)).toBeVisible();
    await expect(markers(page)).toHaveCount(1);
  } finally {
    await room.cleanup();
  }
});

test("TC-TREE-003-01 본인 장식 끌기 → update_ornament 1회, 위치 저장", async ({ page }) => {
  const room = await seedRoom(1);
  try {
    const id = await place(room.clients[0], room.code, 0.5, 0.5);
    await enter(page, room);
    const updates: string[] = [];
    page.on("request", (r) => r.url().includes("/rpc/update_ornament") && updates.push(r.url()));
    const box = (await canvas(page).boundingBox())!;
    const m = (await marker(page, id).boundingBox())!;
    await page.mouse.move(m.x + m.width / 2, m.y + m.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.35, box.y + box.height * 0.6, { steps: 8 });
    await page.mouse.up();
    await expect.poll(async () => (await roomState(room.code)).ornaments[0].x).toBeCloseTo(0.35, 2);
    expect((await roomState(room.code)).ornaments[0].y).toBeCloseTo(0.6, 2);
    expect(updates).toHaveLength(1);
    await expect(memo(page)).toHaveCount(0);
  } finally {
    await room.cleanup();
  }
});

test("TC-TREE-003-01b 끌기 대안: 메뉴 옮기기 후 탭", async ({ page }) => {
  const room = await seedRoom(1);
  try {
    const id = await place(room.clients[0], room.code, 0.5, 0.5);
    await enter(page, room);
    await marker(page, id).click();
    await memo(page).getByRole("button", { name: "옮기기" }).click();
    await page.getByRole("button", { name: "여기로 옮기기" }).click({ position: { x: 100, y: 300 } });
    const box = (await canvas(page).boundingBox())!;
    await expect.poll(async () => (await roomState(room.code)).ornaments[0].x).toBeCloseTo(100 / box.width, 2);
  } finally {
    await room.cleanup();
  }
});

test("TC-TREE-003-02·TC-MEAS-001-01 본인 장식 지우기 → 화면·서버에서 제거, 다시 놓아도 first_ornament_at은 첫 시각", async ({ page }) => {
  const room = await seedRoom(1);
  try {
    const id = await place(room.clients[0], room.code, 0.5, 0.5);
    const first = (await roomState(room.code)).participants[0].first_ornament_at;
    expect(first).not.toBeNull();
    await enter(page, room);
    await marker(page, id).click();
    await memo(page).getByRole("button", { name: "지우기" }).click();
    await page.getByRole("dialog", { name: "이 장식을 지울까요?" }).getByRole("button", { name: "지우기" }).click();
    await expect(markers(page)).toHaveCount(0);
    const s = await roomState(room.code);
    expect(s.ornaments).toHaveLength(0);
    expect(s.participants[0].first_ornament_at).toBe(first);
    await place(room.clients[0], room.code, 0.4, 0.4);
    expect((await roomState(room.code)).participants[0].first_ornament_at).toBe(first);
  } finally {
    await room.cleanup();
  }
});

test("TC-TREE-003-03 타인 장식 메뉴는 숨기기만, 직접 호출은 ERR-TREE-001", async ({ page }) => {
  const room = await seedRoom(2);
  try {
    const id = await place(room.clients[1], room.code, 0.5, 0.5, "남의 것");
    await enter(page, room);
    await marker(page, id).click();
    await expect(memo(page).getByRole("button")).toHaveText(["내 화면에서 숨기기"]);
    const [u] = await rpcAsBrowser(page, "update_ornament", { p_ornament_id: id, p_x: 0.1, p_y: 0.1, p_message: null });
    const [d] = await rpcAsBrowser(page, "delete_ornament", { p_ornament_id: id });
    expect(u.body?.message).toBe("ERR-TREE-001");
    expect(d.body?.message).toBe("ERR-TREE-001");
    const [o] = (await roomState(room.code)).ornaments;
    expect([o.x, o.y, o.message]).toEqual([0.5, 0.5, "남의 것"]);
  } finally {
    await room.cleanup();
  }
});

test("TC-TREE-003-04 메시지 수정·삭제 → 검증 후 반영", async ({ page }) => {
  const room = await seedRoom(1);
  try {
    const id = await place(room.clients[0], room.code, 0.5, 0.5, "원래 메시지");
    await enter(page, room);
    const edit = async (value: string) => {
      await marker(page, id).click();
      await memo(page).getByRole("button", { name: "메시지 수정" }).click();
      const sheet = page.getByRole("dialog", { name: "메시지 수정" });
      await sheet.getByLabel("마음을 적어 주세요 (선택, 100자까지)").fill(value);
      await sheet.getByRole("button", { name: "저장" }).click();
      return sheet;
    };
    await edit("시 발");
    await expect(page.getByRole("alert").filter({ hasText: COPY.banned })).toBeVisible();
    await page.keyboard.press("Escape");
    expect((await roomState(room.code)).ornaments[0].message).toBe("원래 메시지");

    await edit("바꾼 메시지");
    await expect.poll(async () => (await roomState(room.code)).ornaments[0].message).toBe("바꾼 메시지");
    await marker(page, id).click();
    await expect(memo(page).getByText("바꾼 메시지")).toBeVisible();
    await page.keyboard.press("Escape");

    await edit("");
    await expect.poll(async () => (await roomState(room.code)).ornaments[0].message).toBeNull();
  } finally {
    await room.cleanup();
  }
});

test("TC-TREE-003-05 다른 기기에서 지운 장식 수정 → 이미 지워짐 안내, 화면에서 제거", async ({ page }) => {
  const room = await seedRoom(1);
  try {
    const id = await place(room.clients[0], room.code, 0.5, 0.5);
    await enter(page, room);
    // 수정 시트를 연 채로 다른 기기에서 지운다(지운 사실은 실시간으로 먼저 와서 마커는 이미 사라질 수 있다)
    await marker(page, id).click();
    await memo(page).getByRole("button", { name: "메시지 수정" }).click();
    await deleteOrnamentAsAdmin(id);
    await page.getByRole("dialog").getByLabel("마음을 적어 주세요 (선택, 100자까지)").fill("늦은 수정");
    await page.getByRole("dialog").getByRole("button", { name: "저장" }).click();
    await expect(toast(page, COPY.gone)).toBeVisible();
    await expect(markers(page)).toHaveCount(0);
  } finally {
    await room.cleanup();
  }
});

test("TC-TREE-004-01 100자 메시지 → 다른 참여자가 열어 탭하면 메시지와 닉네임", async ({ page, browser }) => {
  const room = await seedRoom(2);
  const other = await newPage(browser);
  try {
    const message = "가".repeat(100);
    await enter(page, room);
    await tapTree(page, 0.5, 0.45);
    await page.getByRole("dialog").getByLabel("마음을 적어 주세요 (선택, 100자까지)").fill(message);
    await page.getByRole("dialog").getByRole("button", { name: "달기" }).click();
    await expect.poll(async () => (await roomState(room.code)).ornaments.length).toBe(1);
    const [o] = (await roomState(room.code)).ornaments;
    expect(o.message).toBe(message);

    await enter(other, room, 1);
    await marker(other, o.id).click();
    await expect(memo(other).getByText(message)).toBeVisible();
    await expect(memo(other).getByText(room.nicknames[0], { exact: true })).toBeVisible();
  } finally {
    created.push(await browserUserId(other).catch(() => null));
    await other.context().close();
    await room.cleanup();
  }
});

test("TC-TREE-004-02 101자 → 달기 비활성·안내, 우회 호출은 ERR-TREE-002·행 없음", async ({ page }) => {
  const room = await seedRoom(1);
  try {
    await enter(page, room);
    await tapTree(page, 0.5, 0.45);
    await page.getByRole("dialog").getByLabel("마음을 적어 주세요 (선택, 100자까지)").fill("가".repeat(101));
    await expect(page.getByRole("dialog").getByRole("button", { name: "달기" })).toBeDisabled();
    await expect(page.getByRole("alert").filter({ hasText: COPY.tooLong })).toBeVisible();
    const [r] = await rpcAsBrowser(page, "place_ornament", {
      p_code: room.code,
      p_kind: "ball",
      p_x: 0.5,
      p_y: 0.5,
      p_message: "가".repeat(101),
    });
    expect(r.body?.message).toBe("ERR-TREE-002");
    expect((await roomState(room.code)).ornaments).toHaveLength(0);
  } finally {
    await room.cleanup();
  }
});

test("TC-TREE-004-03 금칙어·우회 표기는 서버 호출 없이 거부·입력 유지, 예외어는 허용", async ({ page }) => {
  const room = await seedRoom(1);
  try {
    await enter(page, room);
    const places: string[] = [];
    page.on("request", (r) => r.url().includes("/rpc/place_ornament") && places.push(r.url()));
    await tapTree(page, 0.5, 0.45);
    const sheet = page.getByRole("dialog");
    const field = sheet.getByLabel("마음을 적어 주세요 (선택, 100자까지)");
    for (const bad of ["시발", "시 발"]) {
      await field.fill(bad);
      await sheet.getByRole("button", { name: "달기" }).click();
      await expect(page.getByRole("alert").filter({ hasText: COPY.banned })).toBeVisible();
      await expect(field).toHaveValue(bad);
    }
    expect(places).toHaveLength(0);
    await field.fill("시발점");
    await sheet.getByRole("button", { name: "달기" }).click();
    await expect.poll(async () => (await roomState(room.code)).ornaments.length).toBe(1);

    const [r] = await rpcAsBrowser(page, "place_ornament", { p_code: room.code, p_kind: "ball", p_x: 0.5, p_y: 0.5, p_message: "시 발" });
    expect(r.body?.message).toBe("ERR-TREE-003");
    expect((await roomState(room.code)).ornaments).toHaveLength(1);
  } finally {
    await room.cleanup();
  }
});

test("TC-TREE-004-04 메시지 비우고 확인 → 메시지 없는 장식", async ({ page }) => {
  const room = await seedRoom(1);
  try {
    await enter(page, room);
    await tapTree(page, 0.5, 0.45);
    await page.getByRole("dialog").getByRole("button", { name: "달기" }).click();
    await expect.poll(async () => (await roomState(room.code)).ornaments.length).toBe(1);
    expect((await roomState(room.code)).ornaments[0].message).toBeNull();
  } finally {
    await room.cleanup();
  }
});

test("TC-TREE-007-01 불 켜기 → 화면·서버 모두 켜짐", async ({ page }) => {
  const room = await seedRoom(1);
  try {
    await enter(page, room);
    await page.getByRole("button", { name: "불 켜기" }).click();
    await expect(page.getByRole("button", { name: "불 끄기" })).toBeVisible();
    await expect(page.getByRole("img", { name: "조명이 켜진 크리스마스 트리" })).toBeVisible();
    expect((await roomState(room.code)).lights).toBe(true);
  } finally {
    await room.cleanup();
  }
});

test("TC-TREE-007-02 A가 켜고 1초 안에 B가 끄기 → 켜짐 유지, changed=false", async ({ page }) => {
  const room = await seedRoom(2);
  try {
    await enter(page, room);
    await page.getByRole("button", { name: "불 켜기" }).click();
    await expect(page.getByRole("button", { name: "불 끄기" })).toBeVisible();
    const { data } = await room.clients[1].rpc("toggle_lights", { p_code: room.code, p_on: false });
    expect(data).toEqual({ lights_on: true, changed: false });
    expect((await roomState(room.code)).lights).toBe(true);
  } finally {
    await room.cleanup();
  }
});

test("TC-TREE-007-03 1분 31번째 조명 조작 → 빈도 안내", async ({ page }) => {
  // waitWindowStart가 최대 25초 기다린다
  test.setTimeout(60_000);
  const room = await seedRoom(1);
  try {
    await enter(page, room);
    await waitWindowStart();
    await rpcAsBrowser(page, "toggle_lights", { p_code: room.code, p_on: false }, 30);
    await page.getByRole("button", { name: "불 켜기" }).click();
    await expect(toast(page, COPY.rate)).toBeVisible();
    await expect(page.getByRole("button", { name: "불 켜기" })).toBeVisible();
  } finally {
    await room.cleanup();
  }
});

test("TC-TREE-008-01·03 숨김은 내 다른 기기에도 적용, 다시 보기로 해제", async ({ page, browser }) => {
  const room = await seedRoom(2);
  const second = await newPage(browser);
  try {
    const id = await place(room.clients[1], room.code, 0.5, 0.5);
    await enter(page, room);
    await marker(page, id).click();
    await memo(page).getByRole("button", { name: "내 화면에서 숨기기" }).click();
    await expect(marker(page, id)).toHaveCount(0);

    await enter(second, room);
    await expect(markers(second)).toHaveCount(0);
    await expect(second.getByText("숨긴 장식 1개 · 다시 보기")).toBeVisible();

    await page.getByRole("button", { name: "숨긴 장식 1개 · 다시 보기" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "다시 보기" }).click();
    await page.keyboard.press("Escape");
    await expect(marker(page, id)).toBeVisible();
  } finally {
    created.push(await browserUserId(second).catch(() => null));
    await second.context().close();
    await room.cleanup();
  }
});

test("TC-TREE-009-01 재입장 링크는 가린 글자로 보이고 복사하면 #k= 링크", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const room = await seedRoom(1);
  try {
    await enter(page, room);
    await page.getByRole("button", { name: "메뉴" }).click();
    await page.getByRole("button", { name: "내 재입장 링크" }).click();
    const panel = page.getByRole("dialog", { name: "내 재입장 링크" });
    await expect(panel.getByTestId("reentry-link")).toContainText(`/t/${room.code}#k=`);
    await expect(panel.getByTestId("reentry-link")).not.toContainText(room.tokens[0]);
    await expect(panel.locator("a")).toHaveCount(0);
    await panel.getByRole("button", { name: "내 재입장 링크 복사" }).click();
    await expect(toast(page, "링크를 복사했어요")).toBeVisible();
    expect(await onTop(toast(page, "링크를 복사했어요"))).toBe(true);
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied).toBe(`${new URL(page.url()).origin}/t/${room.code}#k=${room.tokens[0]}`);
  } finally {
    await room.cleanup();
  }
});

test("TC-TREE-009-02·04 재발급 → 이전 토큰 무효, 다른 기기는 쓰기에서 해제 안내 후 참여 화면", async ({ page, browser }) => {
  const room = await seedRoom(1);
  const y = await newPage(browser);
  const z = await newPage(browser);
  const late = await newPage(browser);
  try {
    await enter(page, room);
    await enter(y, room);
    await enter(z, room);

    await page.getByRole("button", { name: "메뉴" }).click();
    await page.getByRole("button", { name: "내 재입장 링크" }).click();
    const panel = page.getByRole("dialog", { name: "내 재입장 링크" });
    await panel.getByRole("button", { name: "새 링크 만들기" }).click();
    await panel.getByRole("button", { name: "새 링크 만들기" }).click();
    await expect(toast(page, COPY.regenerated)).toBeVisible();
    await expect(panel.getByTestId("reentry-link")).not.toContainText(`#k=${room.tokens[0].slice(0, 4)}`);

    // 이전 토큰은 무효(ERR-REENTRY-001)
    await late.goto(`/t/${room.code}#k=${room.tokens[0]}`);
    await late.getByRole("button", { name: "나로 들어가기" }).click();
    await expect(late.getByRole("alert").filter({ hasText: COPY.reentryBad })).toBeVisible();

    // 해제된 기기 Y: 다음 쓰기에서 ERR-AUTH-002 → 안내와 함께 참여 화면
    await tapTree(y, 0.5, 0.45);
    await y.getByRole("dialog").getByRole("button", { name: "달기" }).click();
    await expect(y.getByRole("status").filter({ hasText: COPY.authLost })).toBeVisible();
    await expect(y.getByRole("button", { name: "참여하기" })).toBeVisible();
    expect((await roomState(room.code)).ornaments).toHaveLength(0);

    // 새로고침 경로: 해제된 기기 Z는 쓰기 없이 다시 열어도 같은 안내와 참여 화면
    await z.reload();
    await expect(z.getByRole("status").filter({ hasText: COPY.authLost })).toBeVisible();
    await expect(z.getByRole("button", { name: "참여하기" })).toBeVisible();
  } finally {
    for (const p of [y, z, late]) {
      created.push(await browserUserId(p).catch(() => null));
      await p.context().close();
    }
    await room.cleanup();
  }
});

test("TC-TREE-011-01 2027-01-24 00:00 KST 이후 → 예고 배너", async ({ page }) => {
  const room = await seedRoom(1);
  try {
    await enter(page, room);
    // 세션을 만든 뒤에 시계를 옮긴다(Turnstile은 기기 시계가 틀리면 실패한다)
    await page.clock.setFixedTime(new Date("2027-01-24T00:00:01+09:00"));
    await page.reload();
    await expect(treeReady(page)).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: COPY.notice })).toBeVisible();
  } finally {
    await room.cleanup();
  }
});

test("TC-TREE-011-02 시즌 종료 후 쓰기(ERR-ROOM-003) → 종료 안내", async ({ page }) => {
  const room = await seedRoom(1);
  try {
    await enter(page, room);
    // 종료 판정은 DB 시각이라 브라우저 시계로는 재현되지 않는다. 서버 응답을 종료 오류로 바꿔 화면 전환만 본다
    await page.route("**/rpc/place_ornament", (r) =>
      r.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify({ code: "P0001", message: "ERR-ROOM-003" }) }),
    );
    await tapTree(page, 0.5, 0.45);
    await page.getByRole("dialog").getByRole("button", { name: "달기" }).click();
    await expect(page.getByRole("heading", { name: COPY.ended })).toBeVisible();
  } finally {
    await room.cleanup();
  }
});

test("SCR-003 뒤로가기: 열린 시트만 닫히고, 닫은 뒤 뒤로가기는 이전 페이지로, 메시지 입력은 유지", async ({ page }) => {
  const room = await seedRoom(1);
  try {
    await page.goto("/");
    await enter(page, room);
    const url = page.url();

    // 메뉴 → 재입장 링크로 시트를 바꿔도 기록은 하나다. 뒤로가기 1번에 시트가 닫히고 트리에 남는다
    await page.getByRole("button", { name: "메뉴" }).click();
    await page.getByRole("dialog", { name: "메뉴" }).getByRole("button", { name: "내 재입장 링크" }).click();
    await expect(page.getByRole("dialog", { name: "내 재입장 링크" })).toBeVisible();
    await page.goBack();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(page.url()).toBe(url);
    await expect(treeReady(page)).toBeVisible();

    // 메시지를 쓰다 뒤로가기로 닫아도 다시 열면 남아 있다
    await tapTree(page, 0.5, 0.5);
    const field = page.getByRole("dialog").getByLabel("마음을 적어 주세요 (선택, 100자까지)");
    await field.fill("쓰던 메시지");
    await page.goBack();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(page.url()).toBe(url);
    await tapTree(page, 0.5, 0.5);
    await expect(field).toHaveValue("쓰던 메시지");

    // 닫기 버튼으로 닫으면 쌓았던 기록을 되돌려, 다음 뒤로가기는 이전 페이지(랜딩)로 간다
    await page.getByRole("dialog").getByRole("button", { name: "닫기" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(page.url()).toBe(url);
    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
  } finally {
    await room.cleanup();
  }
});
