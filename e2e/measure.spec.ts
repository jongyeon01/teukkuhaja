import { expect, test, type Page } from "@playwright/test";
import { interceptAnalytics, type Hit } from "./helpers/analytics";
import { browserUserId, cleanupUsers, joinAs, resultActions, roomState, rpcAsBrowser, seedRoom } from "./helpers/supabase";
import { enter, live, onTop, tapTree, treeReady } from "./helpers/tree";

// REQ-MEAS-001~004, REQ-PRIV-001. 이 파일만 첫 방문(동의 선택 전)에서 시작한다(playwright.config 기본은 "거절")
test.use({ storageState: { cookies: [], origins: [] } });

const banner = (page: Page) => page.getByRole("complementary", { name: "분석 동의" });
const created: (string | null)[] = [];
test.afterEach(async ({ context }) => {
  for (const p of context.pages()) created.push(await browserUserId(p).catch(() => null));
  await cleanupUsers(created.splice(0));
});
function toolRequests(page: Page) {
  const urls: string[] = [];
  page.on("request", (r) => {
    if (/googletagmanager|google-analytics|clarity\.ms/.test(r.url())) urls.push(r.url());
  });
  return urls;
}
const ours = new Set([
  "room_created",
  "participant_joined",
  "co_presence_reached",
  "ornament_placed",
  "image_saved",
  "invite_link_shared",
  "result_shared",
  "room_revisited",
  "survey_answered",
]);

test("TC-MEAS-002-01 첫 방문: 배너, 도구 요청 0건, 최소 지원 폭 768px에서도 제출 버튼·도구 막대가 가려지지 않음", async ({ page }) => {
  const urls = toolRequests(page);
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto("/");
  await expect(banner(page)).toBeVisible();
  await page.getByRole("link", { name: "우리 트리 만들기" }).click();
  await expect(page.getByRole("button", { name: "트리 만들기" })).toBeVisible();
  expect(await onTop(page.getByRole("button", { name: "트리 만들기" }))).toBe(true);

  const room = await seedRoom(1);
  try {
    await enter(page, room);
    await expect(banner(page)).toBeVisible();
    // 고정 배너 밑에 깔린 요소는 "화면 안"으로 보여 scrollIntoView가 움직이지 않는다. 맨 아래까지 내린 뒤 잰다
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    for (const name of ["저장·공유", "방울"]) expect(await onTop(page.getByRole("button", { name, exact: true })), name).toBe(true);
    expect(urls).toEqual([]);
  } finally {
    await room.cleanup();
  }
});

test("TC-MEAS-002-04 자세히 보기: GA·Clarity 각각 국외 이전 사항, 동의 전 도구 요청 0건", async ({ page }) => {
  const urls = toolRequests(page);
  await page.goto("/");
  await banner(page).getByText("자세히 보기").click();
  const table = banner(page).getByRole("table");
  await expect(table.getByRole("columnheader")).toHaveText(["", "Google Analytics", "Microsoft Clarity"]);
  for (const row of ["이전하는 항목", "이전 국가", "이전 시기·방법", "이전받는 자(연락처)", "이용 목적", "보유·이용 기간", "거부 방법과 효과"])
    await expect(table.getByRole("rowheader", { name: row })).toBeVisible();
  await expect(table).toContainText("Google LLC");
  await expect(table).toContainText("Microsoft Corporation");
  await expect(table).toContainText("녹화 30일");
  expect(urls).toEqual([]);
});

test("TC-MEAS-002-04b 최소 지원 폭 768px 입장 화면에서 자세히 보기를 펼쳐도 제목·입력칸이 가려지지 않고, 접으면 제출 버튼이 다시 보인다", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto("/new");
  const submit = page.getByRole("button", { name: "트리 만들기" });
  await expect(submit).toBeVisible();
  // 배너 높이는 하이드레이션 뒤에 반영된다. 그 전에 재면 접힌 배너만큼 올라가기 전 위치를 잰다
  await expect.poll(() => page.evaluate(() => document.documentElement.style.getPropertyValue("--consent-h"))).not.toBe("");
  const before = (await submit.boundingBox())!.y;
  const summary = banner(page).getByText("자세히 보기");
  await summary.click();
  await expect(banner(page).getByRole("table")).toBeVisible();
  // ResizeObserver는 다음 그리기 직전에 돈다. 두 프레임 뒤에 잰다
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  // 펼친 배너는 페이지 위에 겹친다. 고정 제출 영역이 따라 올라가 제목·입력칸을 덮으면 안 된다
  expect((await submit.boundingBox())!.y).toBe(before);
  for (const el of [page.getByRole("heading", { level: 1 }), page.getByLabel("닉네임")]) expect(await onTop(el)).toBe(true);
  await summary.click();
  await expect(banner(page).getByRole("table")).toBeHidden();
  expect(await onTop(submit)).toBe(true);
});

test("TC-MEAS-002-02 좋아요 → 도구 로드, 다른 화면에서 배너 없음", async ({ page }) => {
  const ga = await interceptAnalytics(page);
  const urls = toolRequests(page);
  await page.goto("/");
  await banner(page).getByRole("button", { name: "좋아요" }).click();
  await expect(banner(page)).toHaveCount(0);
  await expect.poll(() => urls.some((u) => u.includes("googletagmanager.com/gtag/js"))).toBe(true);
  await expect.poll(() => urls.some((u) => u.includes("clarity.ms/tag/"))).toBe(true);
  await page.goto("/new");
  await expect(banner(page)).toHaveCount(0);
  await expect.poll(() => ga.hits.some((h) => h.en === "page_view")).toBe(true);
});

test("TC-MEAS-002-03 괜찮아요 → 재방문해도 0건, 처리방침에서 켜면 로드", async ({ page }) => {
  const urls = toolRequests(page);
  await interceptAnalytics(page);
  await page.goto("/");
  await banner(page).getByRole("button", { name: "괜찮아요" }).click();
  await expect(banner(page)).toHaveCount(0);
  await page.reload();
  await page.goto("/new");
  await page.waitForTimeout(500);
  expect(urls).toEqual([]);
  await page.goto("/privacy");
  await expect(page.getByRole("status").filter({ hasText: "꺼져 있어요" })).toBeVisible();
  await page.getByRole("button", { name: "분석 켜기" }).click();
  await expect(page.getByRole("status").filter({ hasText: "켜져 있어요" })).toBeVisible();
  await expect.poll(() => urls.some((u) => u.includes("googletagmanager.com/gtag/js"))).toBe(true);
});

test("TC-PRIV-001-01·02 처리방침: 랜딩·입장·배너에서 연결, 1~17절과 분석 설정", async ({ page }) => {
  await page.goto("/");
  await banner(page).getByRole("link", { name: "개인정보 처리방침" }).click();
  await expect(page).toHaveURL(/\/privacy$/);
  await expect(page.getByRole("heading", { level: 1, name: "트꾸하자 개인정보 처리방침" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2 })).toHaveCount(18); // 1~17절 + 분석 설정
  await expect(page.getByRole("heading", { name: "8. 개인정보의 국외 이전" })).toBeVisible();
  await expect(page.locator("main")).not.toContainText("작성 메모");
  await expect(page.locator("main")).not.toContainText("확인 필요");
  for (const from of ["/", "/new"]) {
    await page.goto(from);
    await page.getByRole("link", { name: "개인정보 처리방침" }).first().click();
    await expect(page).toHaveURL(/\/privacy$/);
  }
});

test("TC-MEAS-003-01·03 동의 상태로 만들기·놓기·재입장·처리방침 이동: GA4에 닉네임·메시지·방 코드·토큰 없음", async ({ page, browser }) => {
  test.setTimeout(90_000);
  const ga = await interceptAnalytics(page);
  const nick = `측정${String(Math.random()).slice(2, 6)}`;
  const message = `비밀메시지${String(Math.random()).slice(2, 6)}`;
  await page.goto("/");
  await banner(page).getByRole("button", { name: "좋아요" }).click();
  // gtag.js가 뜨기 전에 화면을 옮기면 태그의 자동 첫 page_view가 옮긴 뒤 주소로 나간다(실측). 랜딩의 첫 page_view를 기다린다
  await expect.poll(() => ga.hits.some((h) => h.en === "page_view" && new URL(h.dl).pathname === "/"), { timeout: 15_000 }).toBe(true);
  await page.getByRole("link", { name: "우리 트리 만들기" }).click();
  await page.getByLabel("닉네임").fill(nick);
  await page.getByLabel("네, 만 14세 이상이에요").check();
  await page.getByRole("button", { name: "트리 만들기" }).click();
  await expect(treeReady(page)).toBeVisible();
  const code = new URL(page.url()).pathname.split("/")[2];
  await page.keyboard.press("Escape");
  await tapTree(page, 0.5, 0.5);
  await page.getByRole("dialog").getByLabel("마음을 적어 주세요 (선택, 100자까지)").fill(message);
  await page.getByRole("dialog").getByRole("button", { name: "달기" }).click();
  await expect.poll(async () => (await roomState(code)).ornaments.length).toBe(1);
  // 양성 대조(1): 만들기 화면의 room_created는 잡힌다. 트리 화면(/t/)에서는 GA4가 아무것도 보내지 않는다(2026-12-17 결정)
  await expect.poll(() => ga.hits.some((h) => h.en === "room_created" && h.dl.endsWith("/new")), { timeout: 15_000 }).toBe(true);
  await page.waitForTimeout(3000);
  expect(ga.hits.filter((h) => h.dl.includes("/t/"))).toEqual([]);

  // 재입장 링크로 다른 브라우저(동의 상태)에서 들어가 패널을 연다
  await page.getByRole("button", { name: "메뉴" }).click();
  await page.getByRole("button", { name: "내 재입장 링크" }).click();
  const masked = await page.getByTestId("reentry-link").textContent();
  const [tok] = await rpcAsBrowser(page, "get_my_reentry_token", { p_code: code });
  const tokenFull = (tok.body as { reentry_token: string }).reentry_token;
  expect(masked).toContain(tokenFull.slice(0, 4));

  // REQ-MEAS-003/AC-3: 닉네임·메시지·재입장 링크는 마스킹 영역 안, #k= 링크 0건
  for (const loc of [page.getByTestId("reentry-link"), page.locator("li", { hasText: nick }).first()])
    expect(await loc.evaluate((el) => !!el.closest('[data-clarity-mask="true"]'))).toBe(true);
  expect(await page.locator('a[href*="#k="]').count()).toBe(0);
  await page.keyboard.press("Escape");

  const ctx = await browser.newContext({
    storageState: { cookies: [], origins: [{ origin: new URL(page.url()).origin, localStorage: [{ name: "tk:consent", value: "granted" }] }] },
  });
  const other = await ctx.newPage();
  const ga2 = await interceptAnalytics(other);
  try {
    await other.goto(`/t/${code}#k=${tokenFull}`);
    await other.getByRole("button", { name: "나로 들어가기" }).click();
    await expect(treeReady(other)).toBeVisible();
    await other.locator("[data-ornament]").first().click();
    await expect(other.getByRole("group", { name: "장식 메모" })).toContainText(message);
    expect(await other.getByRole("group", { name: "장식 메모" }).evaluate((el) => !!el.closest('[data-clarity-mask="true"]'))).toBe(true);
    // Clarity가 처음 읽은 주소에 토큰이 없다(토큰을 지운 뒤 로드)
    await expect.poll(async () => (await ga2.clarityHrefs()).length).toBeGreaterThan(0);
    for (const h of await ga2.clarityHrefs()) expect(h).not.toContain("#k=");
    // 방 주소에서 처음 연 페이지는 GA4를 불러오지 않는다(첫 자동 page_view가 실제 주소를 그대로 보내기 때문, 2026-12-17 실측)
    await other.waitForTimeout(1500);
    expect(ga2.hits).toEqual([]);
    expect(await other.evaluate(() => !!document.querySelector('script[src*="googletagmanager.com"]'))).toBe(false);
    // 앱 안 이동으로 처리방침에 가면 그때 불러온다. 그 첫 page_view의 이전 주소는 출처만(Referrer-Policy strict-origin)
    await other.locator('a[href="/"]').first().click();
    await expect.poll(() => ga2.hits.some((h) => h.en === "page_view"), { timeout: 15_000 }).toBe(true);

    // 트리 → 처리방침(referrer가 실리도록 주소 이동) → 새로고침
    // page.goto는 referrer를 싣지 않아 dr 검사가 비게 된다. 페이지 안에서 주소를 옮긴다
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    await page.evaluate(() => (location.href = "/privacy"));
    await expect(page.getByRole("heading", { name: "분석 설정" })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("heading", { name: "분석 설정" })).toBeVisible();

    // 양성 대조(2): 트리에서 주소 이동으로 연 처리방침의 첫 page_view. 이전 주소는 경로 없이 출처만이다
    await expect
      .poll(() => ga.hits.some((h) => h.en === "page_view" && h.dl.endsWith("/privacy") && /^http:\/\/localhost:3001\/?$/.test(h.dr)), { timeout: 15_000 })
      .toBe(true);
    // 첫 로드 page_view는 1건(중복 config 없음)
    expect(ga.hits.filter((h) => h.en === "page_view" && new URL(h.dl).pathname === "/")).toHaveLength(1);

    const raw = [...ga.raws, ...ga2.raws].map((r) => decodeURIComponent(r.replace(/\+/g, " ")));
    expect(raw.length).toBeGreaterThan(0);
    for (const r of raw) for (const bad of [nick, message, code, tokenFull, "#k="]) expect(r, bad).not.toContain(bad);
  } finally {
    created.push(await browserUserId(other).catch(() => null));
    await ctx.close();
  }
});

test("TC-MEAS-004-01 room_created는 1건·속성 없음, 트리 화면 행동은 GA4로 보내지 않음", async ({ page, browser, context }) => {
  test.setTimeout(90_000);
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "canShare", { value: () => true, configurable: true });
    Object.defineProperty(navigator, "share", { value: async () => {}, configurable: true });
  });
  const ga = await interceptAnalytics(page);
  await page.goto("/");
  await banner(page).getByRole("button", { name: "좋아요" }).click();
  await page.getByRole("link", { name: "우리 트리 만들기" }).click();
  await page.getByLabel("닉네임").fill(`벤트${String(Math.random()).slice(2, 6)}`);
  await page.getByLabel("네, 만 14세 이상이에요").check();
  await page.getByRole("button", { name: "트리 만들기" }).click();
  await expect(treeReady(page)).toBeVisible();
  await page.keyboard.press("Escape");
  const code = new URL(page.url()).pathname.split("/")[2];

  // 두 번째 참여자 B(동의 상태, 초대 링크로 바로 들어옴)
  const joined = await joinAs(code, `비${String(Math.random()).slice(2, 6)}`);
  const { data: tok } = await joined.client.rpc("get_my_reentry_token", { p_code: code });
  const bctx = await browser.newContext({
    storageState: { cookies: [], origins: [{ origin: "http://localhost:3001", localStorage: [{ name: "tk:consent", value: "granted" }] }] },
  });
  const b = await bctx.newPage();
  const gb = await interceptAnalytics(b);
  try {
    await b.goto(`/t/${code}#k=${tok.reentry_token}`);
    await b.getByRole("button", { name: "나로 들어가기" }).click();
    await expect(treeReady(b)).toBeVisible();
    await expect(live(page).getByRole("listitem")).toHaveCount(2);

    // 트리 화면 행동(놓기·저장·복사·공유): 판정 기록은 남고 GA4로는 아무것도 나가지 않는다
    await tapTree(page, 0.5, 0.5);
    await page.getByRole("dialog").getByRole("button", { name: "달기" }).click();
    await page.getByRole("button", { name: "저장·공유" }).click();
    const sheet = page.getByRole("dialog", { name: "저장·공유" });
    await expect(sheet.getByRole("button", { name: "트리 이미지 저장" })).toBeEnabled();
    await Promise.all([page.waitForEvent("download"), sheet.getByRole("button", { name: "트리 이미지 저장" }).click()]);
    await sheet.getByRole("button", { name: "초대 링크 복사" }).click();
    await sheet.getByRole("button", { name: "트리 자랑하기" }).click();
    await expect.poll(() => resultActions(code)).toEqual(["image_saved", "result_shared"]);
    await page.waitForTimeout(3000);

    const ourHits = (): Hit[] => [...ga.hits, ...gb.hits].filter((h) => ours.has(h.en));
    expect(ourHits().map((h) => h.en)).toEqual(["room_created"]);
    expect(ourHits()[0].ep).toEqual({});
    expect([...ga.hits, ...gb.hits].filter((h) => h.dl.includes("/t/"))).toEqual([]);
    expect(gb.hits).toEqual([]);
  } finally {
    created.push(await browserUserId(b).catch(() => null), joined.userId);
    await bctx.close();
  }
});

test("TC-MEAS-003-01b gtag.js가 늦게 떠도(느린 망) 트리로 이동한 뒤 방 코드가 GA4로 나가지 않음", async ({ page }) => {
  test.setTimeout(60_000);
  const ga = await interceptAnalytics(page);
  // 태그 스크립트를 6초 늦춘다: 동의 → 만들기 → /t/방코드 도착 뒤에 태그가 실행된다(2026-12-17 이 조건에서 방 코드가 실제로 새는 것을 재현)
  await page.route(/googletagmanager\.com\/gtag\/js/, async (r) => {
    const res = await r.fetch();
    await new Promise((ok) => setTimeout(ok, 6000));
    await r.fulfill({ response: res });
  });
  await page.goto("/new");
  await banner(page).getByRole("button", { name: "좋아요" }).click();
  await page.getByLabel("닉네임").fill(`느림${String(Math.random()).slice(2, 6)}`);
  await page.getByLabel("네, 만 14세 이상이에요").check();
  await page.getByRole("button", { name: "트리 만들기" }).click();
  await expect(treeReady(page)).toBeVisible();
  // 만든 직후 열리는 재입장 링크 패널을 닫는다
  await expect(page.getByRole("dialog", { name: "내 재입장 링크" })).toBeVisible();
  await page.keyboard.press("Escape");
  const code = new URL(page.url()).pathname.split("/")[2];
  // 태그가 실행되고 남은 것을 보낼 시간을 준다. 동의 직후 쌓인 room_created는 트리 이동 전에 끈 상태로 처리돼 버려진다(느린 망에서 만든 사람의
  // room_created는 사라짐). 트리를 떠나 랜딩에 오면 GA4가 다시 켜져 그 화면 page_view가 잡힌다(GA4가 살아 있고 가로채고 있다는 양성 대조)
  await page.waitForTimeout(9000);
  await page.getByRole("link", { name: "트꾸하자" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect.poll(() => ga.hits.length, { timeout: 15_000 }).toBeGreaterThan(0);
  await page.waitForTimeout(2000);
  for (const r of ga.raws) expect(decodeURIComponent(r)).not.toContain(code);
  expect(ga.hits.filter((h) => h.dl.includes("/t/"))).toEqual([]);
});

test("TC-MEAS-001-04 분석 거절해도 판정 기록은 남는다", async ({ page }) => {
  const room = await seedRoom(1);
  try {
    await page.goto("/");
    await banner(page).getByRole("button", { name: "괜찮아요" }).click();
    await enter(page, room);
    await tapTree(page, 0.5, 0.5);
    await page.getByRole("dialog").getByRole("button", { name: "달기" }).click();
    await page.getByRole("button", { name: "저장·공유" }).click();
    const save = page.getByRole("dialog", { name: "저장·공유" }).getByRole("button", { name: "트리 이미지 저장" });
    await expect(save).toBeEnabled();
    await Promise.all([page.waitForEvent("download"), save.click()]);
    await expect.poll(() => resultActions(room.code)).toEqual(["image_saved"]);
    expect((await roomState(room.code)).participants[0].first_ornament_at).not.toBeNull();
  } finally {
    await room.cleanup();
  }
});
