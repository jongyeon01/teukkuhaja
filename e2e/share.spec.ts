import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { browserUserId, cleanupUsers, resultActions, roomState, seedRoom } from "./helpers/supabase";
import { enter, live, markers, onTop } from "./helpers/tree";

// SCR-004 저장·공유(REQ-SHARE-001~004). 브라우저 기능(클립보드·Web Share)은 addInitScript로 모킹한다.
// 이미지 생성(@webkit 태그)은 WebKit에서도 돌린다: SVG→canvas 동작이 엔진마다 다르기 때문이다(playwright.config webkit 프로젝트).

const COPY = {
  copied: "링크를 복사했어요",
  copyFail: "복사가 안 됐어요. 아래 링크를 길게 눌러 복사해 주세요.",
  saved: "이미지를 저장했어요",
  makeFail: "이미지를 만들지 못했어요. 다시 시도해 주세요.",
  inApp: "이 앱 안에서는 바로 저장이 안 될 수 있어요.",
  invite: "같이 트리 꾸미자! 링크로 바로 들어와 🎄",
  result: "우리가 함께 꾸민 트리예요 🎄",
};
const created: (string | null)[] = [];
test.afterEach(async ({ context }) => {
  for (const p of context.pages()) created.push(await browserUserId(p).catch(() => null));
  await cleanupUsers(created.splice(0));
});

const sheet = (page: Page) => page.getByRole("dialog", { name: "저장·공유" });
const saveBtn = (page: Page) => sheet(page).getByRole("button", { name: "트리 이미지 저장" });
async function openShare(page: Page) {
  await page.getByRole("button", { name: "저장·공유" }).click();
  await expect(sheet(page)).toBeVisible();
  await expect(saveBtn(page)).toBeEnabled();
}
const toast = (page: Page, text: string) => page.getByRole("status").filter({ hasText: text });

// Web Share 모킹. mode: done(완료) | abort(취소) | fail(NotAllowedError) | none(미지원). canFiles: 파일 공유 가능 여부
async function mockShare(page: Page, mode: "done" | "abort" | "fail" | "none", canFiles = true) {
  await page.addInitScript(
    ({ mode, canFiles }) => {
      const w = window as unknown as { shared: unknown[] };
      w.shared = [];
      if (mode === "none") {
        Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
        Object.defineProperty(navigator, "canShare", { value: undefined, configurable: true });
        return;
      }
      Object.defineProperty(navigator, "canShare", { value: () => canFiles, configurable: true });
      Object.defineProperty(navigator, "share", {
        configurable: true,
        value: async (d: ShareData) => {
          w.shared.push({ text: d.text, url: d.url, files: d.files?.map((f) => ({ name: f.name, type: f.type, size: f.size })) });
          if (mode === "abort") throw new DOMException("cancel", "AbortError");
          if (mode === "fail") throw new DOMException("denied", "NotAllowedError");
        },
      });
    },
    { mode, canFiles },
  );
}
const shared = (page: Page) => page.evaluate(() => (window as unknown as { shared: { text?: string; url?: string; files?: { name: string; type: string; size: number }[] }[] }).shared);

// PNG 머리(IHDR)의 가로·세로
function pngSize(buf: Buffer) {
  expect(buf.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
}

test("TC-SHARE-001-01 초대 링크 복사 → 클립보드에 방 URL, 토스트", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const room = await seedRoom(1);
  try {
    await enter(page, room);
    await openShare(page);
    const url = `${new URL(page.url()).origin}/t/${room.code}`;
    await expect(sheet(page).getByTestId("invite-link")).toHaveText(url);
    await sheet(page).getByRole("button", { name: "초대 링크 복사" }).click();
    await expect(toast(page, COPY.copied)).toBeVisible();
    // 시트(최상위 층) 아래에 깔리지 않고 보인다
    expect(await onTop(toast(page, COPY.copied))).toBe(true);
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(url);
    expect(await resultActions(room.code)).toEqual([]);
  } finally {
    await room.cleanup();
  }
});

test("TC-SHARE-001-02 클립보드 거부 → 안내, 링크 칸이 선택된 상태", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: () => Promise.reject(new DOMException("denied", "NotAllowedError")) },
    });
  });
  const room = await seedRoom(1);
  try {
    await enter(page, room);
    await openShare(page);
    await sheet(page).getByRole("button", { name: "초대 링크 복사" }).click();
    await expect(sheet(page).getByRole("alert").filter({ hasText: COPY.copyFail })).toBeVisible();
    expect(await page.evaluate(() => window.getSelection()?.toString())).toBe(`${new URL(page.url()).origin}/t/${room.code}`);
  } finally {
    await room.cleanup();
  }
});

test("TC-SHARE-002-01 초대 링크 보내기: 문구와 URL, 취소해도 오류 없음", async ({ page }) => {
  await mockShare(page, "abort");
  const room = await seedRoom(1);
  try {
    await enter(page, room);
    await openShare(page);
    await sheet(page).getByRole("button", { name: "초대 링크 보내기" }).click();
    await expect.poll(() => shared(page)).toHaveLength(1);
    expect((await shared(page))[0]).toEqual({ text: COPY.invite, url: `${new URL(page.url()).origin}/t/${room.code}` });
    await expect(page.getByRole("status").filter({ hasText: "문제" })).toHaveCount(0);
    expect(await resultActions(room.code)).toEqual([]);
  } finally {
    await room.cleanup();
  }
});

test("TC-SHARE-002-02·004-03 Web Share 미지원 → 보내기·자랑하기 버튼 없음", async ({ page }) => {
  await mockShare(page, "none");
  const room = await seedRoom(1);
  try {
    await enter(page, room);
    await openShare(page);
    await expect(sheet(page).getByRole("button", { name: "초대 링크 보내기" })).toHaveCount(0);
    await expect(sheet(page).getByRole("button", { name: "트리 자랑하기" })).toHaveCount(0);
    await expect(sheet(page).getByRole("button", { name: "초대 링크 복사" })).toBeVisible();
  } finally {
    await room.cleanup();
  }
});

test("TC-SHARE-003-01 이미지 저장 → PNG 1080×1350 다운로드, 토스트, image_saved 1행(두 번 저장해도) @webkit", async ({ page }) => {
  const room = await seedRoom(2);
  try {
    await room.clients[1].rpc("place_ornament", { p_code: room.code, p_kind: "gift", p_x: 0.5, p_y: 0.5, p_message: null });
    await enter(page, room);
    await openShare(page);
    for (let i = 0; i < 2; i++) {
      const [dl] = await Promise.all([page.waitForEvent("download"), saveBtn(page).click()]);
      expect(dl.suggestedFilename()).toBe("teukkuhaja-tree.png");
      expect(pngSize(await readFile((await dl.path())!))).toEqual({ w: 1080, h: 1350 });
    }
    await expect(toast(page, COPY.saved)).toBeVisible();
    await expect.poll(() => resultActions(room.code)).toEqual(["image_saved"]);
  } finally {
    await room.cleanup();
  }
});

test("TC-SHARE-003-02 숨김 2개 → 안내 \"2개\", 이미지에 숨긴 장식 없음, 메시지·닉네임 글자 없음 @webkit", async ({ page }) => {
  // 이미지에 쓰인 SVG를 가로챈다(메시지·닉네임 글자가 없는지 확인)
  await page.addInitScript(() => {
    const w = window as unknown as { svgs: Promise<string>[] };
    w.svgs = [];
    const orig = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (o: Blob | MediaSource) => {
      if (o instanceof Blob && o.type === "image/svg+xml") w.svgs.push(o.text());
      return orig(o);
    };
  });
  const room = await seedRoom(2, ["숨김확인", "다른친구"]);
  try {
    // 조명은 끈다(켜진 하늘색 조명이 장식 하늘색과 비슷하다). 장식은 조명·가랜드에서 떨어진 잎 위
    const put = async (x: number, y: number) =>
      (await room.clients[1].rpc("place_ornament", { p_code: room.code, p_kind: "gift", p_x: x, p_y: y, p_message: "비밀메시지" })).data.id as string;
    const shown = { x: 0.6, y: 0.45 };
    const hidden = [
      { x: 0.4, y: 0.45 },
      { x: 0.5, y: 0.82 },
    ];
    await put(shown.x, shown.y);
    for (const h of hidden) await room.clients[0].rpc("set_hidden", { p_ornament_id: await put(h.x, h.y), p_hidden: true });
    await enter(page, room);
    await expect(markers(page)).toHaveCount(1);
    await openShare(page);
    await expect(sheet(page).getByText("숨긴 장식 2개는 이미지에 포함되지 않아요.")).toBeVisible();
    const [dl] = await Promise.all([page.waitForEvent("download"), saveBtn(page).click()]);
    const b64 = (await readFile((await dl.path())!)).toString("base64");

    // 장식 상자 안의 하늘색(#6FB7E8) 픽셀 수. 이미지 안 트리 영역: 가로 90~990, 세로 112.5부터 1125px
    const counts = await page.evaluate(
      async ({ b64, boxes }) => {
        const img = new Image();
        img.src = `data:image/png;base64,${b64}`;
        await img.decode();
        const c = document.createElement("canvas");
        c.width = img.width;
        c.height = img.height;
        const ctx = c.getContext("2d")!;
        ctx.drawImage(img, 0, 0);
        return boxes.map(({ x, y }) => {
          const cx = 90 + x * 900;
          const cy = 112.5 + y * 1125;
          const d = ctx.getImageData(cx - 40, cy - 40, 80, 80).data;
          let n = 0;
          for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - 111) < 25 && Math.abs(d[i + 1] - 183) < 25 && Math.abs(d[i + 2] - 232) < 25) n++;
          return n;
        });
      },
      { b64, boxes: [shown, ...hidden] },
    );
    console.log("gift blue pixels [shown, hidden1, hidden2]", counts);
    expect(counts[0]).toBeGreaterThan(500);
    expect(counts[1]).toBeLessThan(20);
    expect(counts[2]).toBeLessThan(20);

    const svgs = await page.evaluate(() => Promise.all((window as unknown as { svgs: Promise<string>[] }).svgs));
    expect(svgs.length).toBeGreaterThan(0);
    for (const s of svgs) {
      expect(s).not.toContain("<text");
      expect(s).not.toContain("비밀메시지");
      expect(s).not.toContain("숨김확인");
      expect(s).not.toContain("다른친구");
    }
  } finally {
    await room.cleanup();
  }
});

test("TC-SHARE-003-03 이미지 생성 실패 → 안내, 저장 버튼 비활성, 기록 없음 @webkit", async ({ page }) => {
  // 인코딩 실패: 브라우저는 인코딩할 수 없으면 "data:,"를 돌려준다(HTML 표준 toDataURL)
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.toDataURL = () => "data:,";
  });
  const room = await seedRoom(1);
  try {
    await enter(page, room);
    await page.getByRole("button", { name: "저장·공유" }).click();
    await expect(sheet(page).getByRole("alert").filter({ hasText: COPY.makeFail })).toBeVisible();
    await expect(saveBtn(page)).toBeDisabled();
    await page.waitForTimeout(500);
    expect(await resultActions(room.code)).toEqual([]);
  } finally {
    await room.cleanup();
  }
});

test("TC-SHARE-003-04 인앱 브라우저 → 다운로드 대신 이미지·안내, image_saved 기록", async ({ browser }) => {
  // 휴대폰은 안내 페이지로 막히므로(src/proxy.ts) 인앱 경로는 태블릿 카카오톡으로 확인한다
  const ctx = await browser.newContext({
    userAgent:
      "Mozilla/5.0 (iPad; CPU OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 KAKAOTALK 10.9.0",
  });
  const page = await ctx.newPage();
  const room = await seedRoom(1);
  try {
    await enter(page, room);
    await openShare(page);
    let downloaded = false;
    page.on("download", () => (downloaded = true));
    await saveBtn(page).click();
    await expect(sheet(page).getByText(COPY.inApp)).toBeVisible();
    await expect(sheet(page).getByRole("img", { name: "우리가 함께 꾸민 트리 이미지" })).toBeVisible();
    await expect.poll(() => resultActions(room.code)).toEqual(["image_saved"]);
    expect(downloaded).toBe(false);
  } finally {
    created.push(await browserUserId(page).catch(() => null));
    await ctx.close();
    await room.cleanup();
  }
});

test("TC-SHARE-004-01 트리 자랑하기: 파일 공유, 취소면 기록 없음·완료면 result_shared", async ({ page }) => {
  await mockShare(page, "abort");
  const room = await seedRoom(1);
  try {
    await enter(page, room);
    await openShare(page);
    await sheet(page).getByRole("button", { name: "트리 자랑하기" }).click();
    await expect.poll(() => shared(page)).toHaveLength(1);
    const [s] = await shared(page);
    expect(s.text).toBe(COPY.result);
    expect(s.files).toEqual([{ name: "teukkuhaja-tree.png", type: "image/png", size: expect.any(Number) }]);
    await page.waitForTimeout(500);
    expect(await resultActions(room.code)).toEqual([]);

    // 같은 페이지에서 완료 모드로 바꿔 다시 공유
    await page.evaluate(() => {
      const w = window as unknown as { shared: unknown[] };
      Object.defineProperty(navigator, "share", {
        configurable: true,
        value: async (d: ShareData) => void w.shared.push({ text: d.text, files: d.files?.length }),
      });
    });
    await sheet(page).getByRole("button", { name: "트리 자랑하기" }).click();
    await expect.poll(() => resultActions(room.code)).toEqual(["result_shared"]);
  } finally {
    await room.cleanup();
  }
});

test("TC-SHARE-004-01b 공유 거부(NotAllowedError) → 안내, 기록 없음", async ({ page }) => {
  await mockShare(page, "fail");
  const room = await seedRoom(1);
  try {
    await enter(page, room);
    await openShare(page);
    await sheet(page).getByRole("button", { name: "트리 자랑하기" }).click();
    await expect(toast(page, "잠시 문제가 생겼어요. 다시 시도해 주세요.")).toBeVisible();
    await page.waitForTimeout(500);
    expect(await resultActions(room.code)).toEqual([]);
  } finally {
    await room.cleanup();
  }
});

test("TC-SHARE-004-02 파일 공유 불가 → 결과 문구와 방 링크, result_shared", async ({ page }) => {
  await mockShare(page, "done", false);
  const room = await seedRoom(1);
  try {
    await enter(page, room);
    await openShare(page);
    await sheet(page).getByRole("button", { name: "트리 자랑하기" }).click();
    await expect.poll(() => shared(page)).toHaveLength(1);
    expect((await shared(page))[0]).toEqual({ text: COPY.result, url: `${new URL(page.url()).origin}/t/${room.code}` });
    await expect.poll(() => resultActions(room.code)).toEqual(["result_shared"]);
  } finally {
    await room.cleanup();
  }
});

test("TC-TREE-006-03b 혼자 안내의 친구 초대하기 → 저장·공유 시트", async ({ page }) => {
  const room = await seedRoom(1);
  try {
    await enter(page, room);
    await live(page).getByRole("button", { name: "친구 초대하기" }).click();
    await expect(sheet(page)).toBeVisible();
  } finally {
    await room.cleanup();
  }
});

test("SCR-004 §13 장식 100개 이미지 생성 시간(로컬)", async ({ page }) => {
  test.setTimeout(90_000);
  const room = await seedRoom(5);
  try {
    for (const [i, c] of room.clients.entries())
      for (let k = 0; k < 20; k++)
        await c.rpc("place_ornament", { p_code: room.code, p_kind: "ball", p_x: 0.25 + (k % 10) * 0.05, p_y: 0.3 + i * 0.1 + Math.floor(k / 10) * 0.04, p_message: null });
    expect((await roomState(room.code)).ornaments).toHaveLength(100);
    await enter(page, room);
    await expect(markers(page)).toHaveCount(100);
    const times: number[] = [];
    for (let i = 0; i < 5; i++) {
      const t = Date.now();
      await openShare(page);
      // 시트를 연 뒤 300ms 기다렸다 만들기 시작한다(실시간 변경 묶기). 그 시간은 뺀다
      times.push(Date.now() - t - 300);
      await page.keyboard.press("Escape");
      await expect(sheet(page)).toHaveCount(0);
    }
    times.sort((a, b) => a - b);
    console.log(`SCR-004 image build ms (100 ornaments): ${times.join(",")}`);
    expect(times[times.length - 1]).toBeLessThan(2000);
  } finally {
    await room.cleanup();
  }
});
