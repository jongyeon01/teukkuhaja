import { expect, test, type Page } from "@playwright/test";
import { browserUserId, cleanupUsers, seedRoom, signupWithoutCaptcha } from "./helpers/supabase";
import { tapTree, treeReady } from "./helpers/tree";

// PRD 16 보안 헤더. CSP 위반 0건은 실제 스크립트(gtag.js·Clarity·Turnstile)를 받아 확인한다.
// 수집 요청만 가로채 204로 끝내 운영 데이터에 남기지 않는다(CSP 검사는 요청이 네트워크로 나가기 전에 일어난다)
test.use({ storageState: { cookies: [], origins: [{ origin: "http://localhost:3001", localStorage: [{ name: "tk:consent", value: "granted" }] }] } });

test("보안 헤더 4종이 모든 화면 응답에 붙는다", async ({ request }) => {
  for (const path of ["/", "/new", "/privacy", "/t/ABCDEFGH"]) {
    const h = (await request.get(path)).headers();
    expect(h["content-security-policy"], path).toContain("default-src 'self'");
    expect(h["content-security-policy"], path).toContain("frame-ancestors 'none'");
    expect(h["strict-transport-security"], path).toContain("max-age=31536000");
    expect(h["referrer-policy"], path).toBe("strict-origin");
    expect(h["x-content-type-options"], path).toBe("nosniff");
  }
});

async function watchCsp(page: Page) {
  const errors: string[] = [];
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (e) => {
      const w = window as unknown as { __csp: string[] };
      (w.__csp ??= []).push(`${e.violatedDirective} ${e.blockedURI}`);
    });
  });
  page.on("console", (m) => {
    if (/Content Security Policy/i.test(m.text())) errors.push(m.text());
  });
  await page.route(/google-analytics\.com\/g\/collect|google\.com\/(g|ccm)\/collect/, (r) => r.fulfill({ status: 204 }));
  // Clarity는 스크립트 2개(www.clarity.ms/tag, scripts.clarity.ms)만 실제로 받고, 업로드·쿠키 동기화(c.bing.com 등)는 끊는다
  await page.route(
    (u) => /(^|\.)(clarity\.ms|bing\.com)$/.test(u.hostname) && !(u.hostname === "www.clarity.ms" || u.hostname === "scripts.clarity.ms"),
    (r) => r.fulfill({ status: 204 }),
  );
  return async () => [...errors, ...(await page.evaluate(() => (window as unknown as { __csp?: string[] }).__csp ?? []))];
}

test("CSP 위반 0건: 동의 상태로 랜딩 → 만들기(Turnstile) → 트리 놓기·이미지 → 처리방침", async ({ page }) => {
  const violations = await watchCsp(page);
  const tools: string[] = [];
  page.on("request", (r) => {
    tools.push(new URL(r.url()).host);
  });
  try {
    await page.goto("/");
    await expect.poll(() => tools.includes("www.googletagmanager.com")).toBe(true);
    expect(await violations()).toEqual([]);

    await page.getByRole("link", { name: "우리 트리 만들기" }).click();
    await page.getByLabel("닉네임").fill(`보안${String(Math.random()).slice(2, 6)}`);
    await page.getByLabel("네, 만 14세 이상이에요").check();
    await page.getByRole("button", { name: "트리 만들기" }).click();
    await expect(treeReady(page)).toBeVisible();
    expect(await violations()).toEqual([]);

    await page.keyboard.press("Escape");
    await tapTree(page, 0.5, 0.5);
    await page.getByRole("dialog").getByRole("button", { name: "달기" }).click();
    await expect(page.locator("[data-ornament]")).toHaveCount(1);
    await page.getByRole("button", { name: "저장·공유" }).click();
    const save = page.getByRole("dialog", { name: "저장·공유" }).getByRole("button", { name: "트리 이미지 저장" });
    await expect(save).toBeEnabled();
    const download = page.waitForEvent("download");
    await save.click();
    await download;
    expect(await violations()).toEqual([]);

    // 페이지 전체를 새로 불러 처리방침에서도 스크립트가 다시 뜨게 한다(테스트 코드라 라우터를 쓸 수 없다)
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    await page.evaluate(() => (location.href = "/privacy"));
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.waitForTimeout(2000);
    expect(await violations()).toEqual([]);
    // 실제로 외부 스크립트를 다 받아 본 경우에만 의미가 있다(양성 대조)
    for (const host of ["www.googletagmanager.com", "www.clarity.ms", "scripts.clarity.ms", "challenges.cloudflare.com"]) expect(tools, host).toContain(host);
  } finally {
    await cleanupUsers([await browserUserId(page).catch(() => null)]);
  }
});

test("TC-OG-001-01 방 링크 HTML <head>: 고정 OG 제목·설명·이미지, 방 내용 없음", async ({ request }) => {
  const room = await seedRoom(1);
  try {
    const message = `메시지${String(Math.random()).slice(2, 6)}`;
    await room.clients[0].rpc("place_ornament", { p_code: room.code, p_kind: "ball", p_x: 0.5, p_y: 0.5, p_message: message });
    const head = (await (await request.get(`/t/${room.code}`)).text()).split("</head>")[0];
    expect(head).toContain('<meta property="og:title" content="트꾸하자 — 같이 트리 꾸미자 🎄"/>');
    expect(head).toContain('<meta property="og:description" content="링크 하나로 친구들과 같은 크리스마스 트리를 함께 꾸며요"/>');
    // 파일 규칙 이미지는 개발 서버에서 localhost 주소로 나온다(운영 빌드는 metadataBase 주소). 경로만 본다
    const og = head.match(/<meta property="og:image" content="https?:\/\/[^/"]+(\/opengraph-image\.png\?[0-9a-f]+)"\/>/);
    expect(og).not.toBeNull();
    const img = await request.get(og![1]);
    expect(img.headers()["content-type"]).toBe("image/png");
    // 카톡 말풍선 확대 문제 때 빠져 있던 길이 헤더(layout.tsx 주석)
    expect(img.headers()["content-length"]).toBeTruthy();
    for (const secret of [room.nicknames[0], message]) expect(head).not.toContain(secret);
  } finally {
    await room.cleanup();
  }
});

test("TC-ABUSE-002-01 captcha 토큰 없는 익명 로그인 → 거부, 사용자 수 그대로", async () => {
  const r = await signupWithoutCaptcha();
  expect(r.status).toBe(400);
  expect(r.body.error_code).toBe("captcha_failed");
  expect(r.after).toBe(r.before);
});
