import { expect, test, type Page } from "@playwright/test";
import { browserUserId, cleanupUsers, joinChannel, outsider, roomState, seedRoom } from "./helpers/supabase";
import { enter, live, marker, markers, newPage, onTop, tapTree } from "./helpers/tree";

// REQ-TREE-005·006, REQ-MEAS-001/AC-2: 방 채널(room:{id})로 다른 참여자의 변화·접속·커서를 받는다.
// 두 브라우저(A·B)를 같은 방 참여자로 열거나, Node 클라이언트(seedRoom의 clients)가 쓰기를 한다.

const COPY = {
  lost: "연결이 끊겼어요. 다시 연결하는 중…",
  back: "다시 연결됐어요",
  alone: "아직 혼자예요. 친구를 불러 볼까요?",
};

const created: (string | null)[] = [];
test.afterEach(async ({ context }) => {
  for (const p of context.pages()) created.push(await browserUserId(p).catch(() => null));
  await cleanupUsers(created.splice(0));
});
async function closeAll(pages: Page[]) {
  for (const p of pages) {
    created.push(await browserUserId(p).catch(() => null));
    await p.context().close();
  }
}
const who = (page: Page) => live(page).getByRole("listitem");

test("TC-TREE-002-01b·003·004-01b·007-01b A의 놓기·조명, 다른 기기의 옮기기·지우기가 B 화면에 반영", async ({ page, browser }) => {
  const room = await seedRoom(2);
  const b = await newPage(browser);
  try {
    await enter(page, room, 0);
    await enter(b, room, 1);
    await expect(live(page)).toBeVisible();
    await expect(live(b)).toBeVisible();

    await tapTree(page, 0.5, 0.45);
    await page.getByRole("dialog").getByRole("button", { name: "메리 크리스마스!" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "달기" }).click();
    await expect.poll(async () => (await roomState(room.code)).ornaments.length).toBe(1);
    const id = (await roomState(room.code)).ornaments[0].id;
    await expect(marker(b, id)).toBeVisible();
    await marker(b, id).click();
    await expect(b.getByRole("group", { name: "장식 메모" }).getByText("메리 크리스마스!")).toBeVisible();
    await b.keyboard.press("Escape");

    await page.getByRole("button", { name: "불 켜기" }).click();
    await expect(b.getByRole("button", { name: "불 끄기" })).toBeVisible();

    // 다른 기기(같은 참여자 A의 Node 세션)에서 옮기고 지운다
    const before = await marker(b, id).getAttribute("style");
    await room.clients[0].rpc("update_ornament", { p_ornament_id: id, p_x: 0.3, p_y: 0.7, p_message: null });
    await expect.poll(() => marker(b, id).getAttribute("style")).not.toBe(before);
    await room.clients[0].rpc("delete_ornament", { p_ornament_id: id });
    await expect(marker(b, id)).toHaveCount(0);
    await expect(marker(page, id)).toHaveCount(0);
  } finally {
    await closeAll([b]);
    await room.cleanup();
  }
});

test("TC-TREE-002-01c 내 놓기는 응답·실시간 이벤트가 겹쳐도 1개만 보인다", async ({ page }) => {
  const room = await seedRoom(1);
  try {
    await enter(page, room);
    await expect(live(page)).toBeVisible();
    for (const [x, y] of [
      [0.4, 0.4],
      [0.5, 0.5],
      [0.6, 0.6],
    ]) {
      await tapTree(page, x, y);
      await page.getByRole("dialog").getByRole("button", { name: "달기" }).click();
    }
    await expect.poll(async () => (await roomState(room.code)).ornaments.length).toBe(3);
    await page.waitForTimeout(1000);
    await expect(markers(page)).toHaveCount(3);
    const ids = (await roomState(room.code)).ornaments.map((o) => o.id).sort();
    const shown = await markers(page).evaluateAll((els) => els.map((e) => e.getAttribute("data-ornament")!).sort());
    expect(shown).toEqual(ids);
  } finally {
    await room.cleanup();
  }
});

test("TC-TREE-005-01 다른 참여자의 변경 100회 반영 p95 1초 이내(로컬)", async ({ page }) => {
  test.setTimeout(120_000);
  const room = await seedRoom(5);
  try {
    // 참여자마다 장식 1개, 각자 20번씩 옮긴다(장식 쓰기 한도 1분 60회는 사용자별)
    const ids: string[] = [];
    for (const c of room.clients) {
      const { data } = await c.rpc("place_ornament", { p_code: room.code, p_kind: "ball", p_x: 0.5, p_y: 0.5, p_message: null });
      ids.push(data.id);
    }
    await enter(page, room, 0);
    await expect(live(page)).toBeVisible();
    await expect(markers(page)).toHaveCount(5);
    await page.evaluate(() => {
      const w = window as unknown as { seen: { id: string; left: string; t: number }[] };
      w.seen = [];
      new MutationObserver((ms) => {
        for (const m of ms) {
          const el = m.target as HTMLElement;
          const id = el.getAttribute("data-ornament");
          if (id) w.seen.push({ id, left: el.style.left, t: Date.now() });
        }
      }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["style"] });
    });
    const sent: { id: string; x: number; t: number }[] = [];
    for (let k = 0; k < 20; k++) {
      for (let i = 1; i < 5; i++) await move(i, k);
      await move(0, k);
    }
    async function move(i: number, k: number) {
      const x = 0.2 + k * 0.01 + i * 0.001;
      sent.push({ id: ids[i], x, t: Date.now() });
      const { error } = await room.clients[i].rpc("update_ornament", { p_ornament_id: ids[i], p_x: x, p_y: 0.5, p_message: null });
      expect(error).toBeNull();
      await new Promise((r) => setTimeout(r, 150));
    }
    await page.waitForTimeout(2000);
    const seen = await page.evaluate(() => (window as unknown as { seen: { id: string; left: string; t: number }[] }).seen);
    const lat = sent.map((s) => {
      const hit = seen.find((v) => v.id === s.id && Math.abs(parseFloat(v.left) / 100 - s.x) < 1e-4);
      return hit ? hit.t - s.t : Infinity;
    });
    lat.sort((a, b) => a - b);
    const p95 = lat[Math.ceil(lat.length * 0.95) - 1];
    console.log(`TC-TREE-005-01 n=${lat.length} p50=${lat[49]}ms p95=${p95}ms max=${lat[lat.length - 1]}ms`);
    expect(lat.filter((v) => v === Infinity)).toHaveLength(0);
    expect(p95).toBeLessThanOrEqual(1000);
  } finally {
    await room.cleanup();
  }
});

test("TC-TREE-005-02·03·TC-TREE-002-04 끊기면 배너·쓰기 비활성(놓기 요청 0건), 끊긴 동안의 변경은 재연결 후 서버와 같아짐", async ({ page }) => {
  const room = await seedRoom(2);
  try {
    const keep = (await room.clients[1].rpc("place_ornament", { p_code: room.code, p_kind: "ball", p_x: 0.4, p_y: 0.4, p_message: null })).data.id;
    const gone = (await room.clients[1].rpc("place_ornament", { p_code: room.code, p_kind: "star", p_x: 0.6, p_y: 0.6, p_message: null })).data.id;
    await enter(page, room);
    await expect(live(page)).toBeVisible();
    const places: string[] = [];
    page.on("request", (r) => r.url().includes("/rpc/place_ornament") && places.push(r.url()));

    await page.context().setOffline(true);
    await expect(page.getByRole("status").filter({ hasText: COPY.lost })).toBeVisible();
    await expect(page.getByRole("button", { name: /^트리에 .+ 달기$/ })).toBeDisabled();
    await expect(page.getByRole("button", { name: "방울", exact: true })).toBeDisabled();
    await expect(page.getByRole("button", { name: "불 켜기" })).toBeDisabled();

    const added = (await room.clients[1].rpc("place_ornament", { p_code: room.code, p_kind: "bell", p_x: 0.5, p_y: 0.7, p_message: null })).data.id;
    await room.clients[1].rpc("delete_ornament", { p_ornament_id: gone });

    await page.context().setOffline(false);
    await expect(page.getByRole("status").filter({ hasText: COPY.back })).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: COPY.lost })).toHaveCount(0);
    const shown = await markers(page).evaluateAll((els) => els.map((e) => e.getAttribute("data-ornament")!).sort());
    expect(shown).toEqual([keep, added].sort());
    expect(places).toHaveLength(0);
  } finally {
    await room.cleanup();
  }
});

test("TC-TREE-005-02b·03b 소켓이 끊기면(브라우저는 온라인) 배너·쓰기 비활성, 다시 연결되면 서버 상태로 맞춤", async ({ page }) => {
  test.setTimeout(60_000);
  const room = await seedRoom(2);
  // 모바일 망 전환·절전 복귀처럼 navigator.onLine은 그대로인데 소켓만 끊기는 경우. 끊긴 동안은 새 연결도 막는다
  let block = false;
  const open: { close: () => Promise<void> }[] = [];
  await page.routeWebSocket(/\/realtime\/v1\/websocket/, (ws) => {
    if (block) return void ws.close({ code: 4000, reason: "blocked" });
    ws.connectToServer();
    open.push({ close: () => ws.close({ code: 4000, reason: "drop" }) });
  });
  try {
    const gone = (await room.clients[1].rpc("place_ornament", { p_code: room.code, p_kind: "star", p_x: 0.6, p_y: 0.6, p_message: null })).data.id;
    await enter(page, room);
    await expect(live(page)).toBeVisible();

    block = true;
    for (const s of open.splice(0)) await s.close();
    await expect(page.getByRole("status").filter({ hasText: COPY.lost })).toBeVisible();
    await expect(page.getByRole("button", { name: /^트리에 .+ 달기$/ })).toBeDisabled();

    const added = (await room.clients[1].rpc("place_ornament", { p_code: room.code, p_kind: "bell", p_x: 0.5, p_y: 0.7, p_message: null })).data.id;
    await room.clients[1].rpc("delete_ornament", { p_ornament_id: gone });

    block = false;
    await expect(page.getByRole("status").filter({ hasText: COPY.back })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole("status").filter({ hasText: COPY.lost })).toHaveCount(0);
    const shown = await markers(page).evaluateAll((els) => els.map((e) => e.getAttribute("data-ornament")!));
    expect(shown).toEqual([added]);
    await expect(page.getByRole("button", { name: /^트리에 .+ 달기$/ })).toBeEnabled();
  } finally {
    await room.cleanup();
  }
});

test("TC-TREE-006-01·03 접속자: 혼자면 안내, B 입장·이탈이 5초 안에 반영", async ({ page, browser }) => {
  const room = await seedRoom(2);
  const b = await newPage(browser);
  try {
    await enter(page, room, 0);
    await expect(who(page)).toHaveText([`${room.nicknames[0][0]}${room.nicknames[0]} (나)`]);
    await expect(live(page).getByText(COPY.alone)).toBeVisible();

    await enter(b, room, 1);
    await expect(who(page)).toHaveCount(2, { timeout: 5000 });
    await expect(who(page).nth(1)).toContainText(room.nicknames[1]);
    await expect(live(page).getByText(COPY.alone)).toHaveCount(0);

    await closeAll([b]);
    await expect(who(page)).toHaveCount(1, { timeout: 5000 });
  } finally {
    if (!b.isClosed()) await closeAll([b]);
    await room.cleanup();
  }
});

test("TC-TREE-006-02 커서: B가 움직이면 A에 닉네임 커서, 전송 초당 2회 이하, 3초 정지 후 흐려짐", async ({ page, browser }) => {
  test.setTimeout(60_000);
  const room = await seedRoom(2);
  const b = await newPage(browser);
  try {
    const bId = (await roomState(room.code)).participants[1].id;
    await enter(page, room, 0);
    let cursorFrames = 0;
    b.on("websocket", (ws) =>
      ws.on("framesent", (f) => {
        const text = typeof f.payload === "string" ? f.payload : f.payload.toString("latin1");
        if (text.includes("cursor")) cursorFrames++;
      }),
    );
    await enter(b, room, 1);
    await expect(live(b)).toBeVisible();
    await expect(who(page)).toHaveCount(2);

    const box = (await b.getByRole("button", { name: /^트리에 .+ 달기$/ }).boundingBox())!;
    const start = Date.now();
    for (let i = 0; Date.now() - start < 10_000; i++) {
      await b.mouse.move(box.x + box.width * (0.3 + 0.4 * Math.abs(Math.sin(i / 10))), box.y + box.height * 0.5);
      await b.waitForTimeout(50);
    }
    const seconds = (Date.now() - start) / 1000;
    const cur = page.locator(`[data-cursor="${bId}"]`);
    await expect(cur).toBeVisible();
    await expect(cur).toContainText(room.nicknames[1]);
    await expect(cur).toHaveCSS("opacity", "1");
    // 마지막 위치를 뒤늦게 보내는 1번까지 허용
    expect(cursorFrames).toBeGreaterThan(5);
    expect(cursorFrames).toBeLessThanOrEqual(Math.ceil(seconds * 2) + 1);
    await expect(cur).toHaveCSS("opacity", "0.35", { timeout: 6000 });
  } finally {
    await closeAll([b]);
    await room.cleanup();
  }
});

test("TC-TREE-001-03 채널: 비참여자 구독은 거부, 같은 topic의 참여자 구독은 성공", async () => {
  const room = await seedRoom(1);
  const stranger = await outsider();
  try {
    const { roomId } = await roomState(room.code);
    const member = await joinChannel(room.clients[0], roomId);
    expect(member.status).toBe("SUBSCRIBED");
    const other = await joinChannel(stranger, roomId);
    expect(other.status).toBe("CHANNEL_ERROR");
    await member.leave();
    await other.leave();
  } finally {
    const { data } = await stranger.auth.getUser();
    await cleanupUsers([data.user?.id ?? null]);
    await room.cleanup();
  }
});

test("BL-001#6 참여자가 흉내 낸 DB 이벤트·커서는 화면에 그려지지 않는다", async ({ page }) => {
  const room = await seedRoom(3);
  try {
    const { roomId } = await roomState(room.code);
    await enter(page, room, 0);
    await expect(live(page)).toBeVisible();
    const listener = await joinChannel(room.clients[2], roomId);
    const sender = await joinChannel(room.clients[1], roomId);
    expect([listener.status, sender.status]).toEqual(["SUBSCRIBED", "SUBSCRIBED"]);

    const fakeId = "00000000-0000-4000-8000-000000000001";
    await sender.ch.send({
      type: "broadcast",
      event: "ornament_upsert",
      payload: { id: fakeId, participant_id: fakeId, kind: "ball", x: 0.5, y: 0.5, message: "가짜메시지" },
    });
    await sender.ch.send({ type: "broadcast", event: "participant_joined", payload: { id: fakeId, nickname: "가짜닉" } });
    await sender.ch.send({ type: "broadcast", event: "cursor", payload: { p: fakeId, x: 0.5, y: 0.5 } });
    // 전달됐다는 증거: 같은 방의 다른 수신자는 세 이벤트를 모두 받았다
    await expect.poll(() => listener.received.map((r) => r.event).sort()).toEqual(["cursor", "ornament_upsert", "participant_joined"]);

    await page.waitForTimeout(1000);
    await expect(marker(page, fakeId)).toHaveCount(0);
    await expect(page.locator(`[data-cursor="${fakeId}"]`)).toHaveCount(0);
    await expect(page.locator("body")).not.toContainText("가짜");
    await listener.leave();
    await sender.leave();
  } finally {
    await room.cleanup();
  }
});

test("TC-MEAS-001-02 동시 접속 도달 시각은 두 번째 참여자 접속 때 1번만 기록", async ({ page, browser }) => {
  const room = await seedRoom(3);
  const b = await newPage(browser);
  const c = await newPage(browser);
  try {
    await enter(page, room, 0);
    await expect(live(page)).toBeVisible();
    await page.waitForTimeout(500);
    expect((await roomState(room.code)).coPresenceAt).toBeNull();
    await enter(b, room, 1);
    await expect.poll(async () => (await roomState(room.code)).coPresenceAt).not.toBeNull();
    const first = (await roomState(room.code)).coPresenceAt;
    await enter(c, room, 2);
    await expect(who(page)).toHaveCount(3);
    await page.waitForTimeout(1000);
    expect((await roomState(room.code)).coPresenceAt).toBe(first);
  } finally {
    await closeAll([b, c]);
    await room.cleanup();
  }
});

test("최소 지원 폭 768px 5명 접속: 접속자 카드가 트리 오른쪽 위(0.8, 0.4)를 덮지 않아 그 자리에 장식을 달 수 있다", async ({ page }) => {
  const room = await seedRoom(5);
  const others: Awaited<ReturnType<typeof joinChannel>>[] = [];
  try {
    await page.setViewportSize({ width: 768, height: 1024 });
    await enter(page, room, 0);
    await expect(live(page)).toBeVisible();
    const { roomId, participants } = await roomState(room.code);
    // 다른 4명은 Node 클라이언트로 같은 채널에 들어와 접속을 알린다(화면과 같은 presence 키 = 참여자 id)
    for (let i = 1; i < 5; i++) {
      const id = participants.find((p) => p.nickname === room.nicknames[i])!.id;
      const c = room.clients[i];
      await c.realtime.setAuth();
      const ch = c.channel(`room:${roomId}`, { config: { private: true, presence: { key: id } } });
      await new Promise<void>((resolve) => ch.subscribe((s) => s === "SUBSCRIBED" && resolve()));
      await ch.track({});
      others.push({ ch, status: "SUBSCRIBED", received: [], leave: () => c.removeChannel(ch) });
    }
    await expect(live(page).getByRole("listitem")).toHaveCount(5);
    await page.keyboard.press("Escape");
    await tapTree(page, 0.8, 0.4);
    await page.getByRole("dialog").getByRole("button", { name: "달기" }).click();
    await expect.poll(async () => (await roomState(room.code)).ornaments.length).toBe(1);
    expect(await onTop(markers(page).first())).toBe(true);
  } finally {
    for (const o of others) await o.leave();
    await room.cleanup();
  }
});
