import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { browserUserId, cleanupUsers, joinAs, participants, seedRoom } from "./helpers/supabase";
import { treeReady } from "./helpers/tree";

const COPY = {
  len: "닉네임은 1~10자로 정해 주세요.",
  dup: "이미 있는 닉네임이에요. 다른 닉네임을 써 주세요.",
  banned: "쓸 수 없는 말이 들어 있어요. 다른 닉네임을 써 주세요.",
  under: "만 14세 미만은 이용할 수 없어요.",
  auth: "자동 입력 방지 확인에 실패했어요. 다시 시도해 주세요.",
  rate: "너무 빨라요! 잠시 후 다시 해 주세요.",
  sys: "잠시 문제가 생겼어요. 다시 시도해 주세요.",
  net: "인터넷 연결을 확인해 주세요.",
  reentryBad: "링크가 바뀌었거나 잘못됐어요. 처음 들어온 기기에서 '내 재입장 링크'를 다시 확인해 주세요.",
  otherMember: "이 브라우저는 이미 이 트리에 다른 닉네임으로 참여했어요.",
  sameBrowser: "다음에도 이 브라우저로 열면 바로 들어와요.",
  already: "이미 참여했나요?",
};
// 숫자만 쓴다(helpers/supabase.ts seedRoom 주석: 영문 조합은 금칙어가 우연히 생긴다)
const tag = () => String(Math.random()).slice(2, 6);

// 각 테스트가 만든 브라우저 익명 사용자·방을 지운다
const created: (string | null)[] = [];
test.afterEach(async ({ context }) => {
  for (const p of context.pages()) created.push(await browserUserId(p).catch(() => null));
  await cleanupUsers(created.splice(0));
});

// 시계를 고정하지 않는다: Turnstile이 브라우저 시계와 실제 시각이 다르면 오류 200100(기기 시계 오류)으로 실패한다(실측).
// 이 테스트들은 실제 날짜(시즌 중)를 전제로 하며, 시즌 종료 동작은 Turnstile이 필요 없는 004-05·gate.spec에서 시계를 고정해 본다.
async function open(page: Page, path: string) {
  await page.goto(path);
}
const nick = (page: Page) => page.getByLabel("닉네임");
const over = (page: Page) => page.getByLabel("네, 만 14세 이상이에요");
const submit = (page: Page, name: string) => page.getByRole("button", { name });
const alert = (page: Page, text: string) => page.getByRole("alert").filter({ hasText: text });

function supabaseRequests(page: Page) {
  const urls: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes(":54321/")) urls.push(r.url());
  });
  return urls;
}

test("TC-ENTRY-001-01 1자·10자 닉네임이면 제출 활성", async ({ page }) => {
  await open(page, "/new");
  await over(page).check();
  await nick(page).fill("가");
  await expect(submit(page, "트리 만들기")).toBeEnabled();
  await nick(page).fill("가나다라마바사아자차");
  await expect(submit(page, "트리 만들기")).toBeEnabled();
});

test("TC-ENTRY-001-02 공백만·11자면 비활성 + 길이 안내", async ({ page }) => {
  await open(page, "/new");
  await over(page).check();
  for (const v of ["   ", "가나다라마바사아자차카"]) {
    await nick(page).fill(v);
    await expect(submit(page, "트리 만들기")).toBeDisabled();
    await expect(page.getByText(COPY.len)).toBeVisible();
  }
});

test("TC-ENTRY-001-03 같은 방 \" 민지 \" → 중복 안내, 입력 유지, 포커스", async ({ page }) => {
  const room = await seedRoom(1, ["민지"]);
  try {
    await open(page, `/t/${room.code}`);
    await nick(page).fill(" 민지 ");
    await over(page).check();
    await submit(page, "참여하기").click();
    await expect(alert(page, COPY.dup)).toBeVisible();
    await expect(nick(page)).toHaveValue(" 민지 ");
    await expect(nick(page)).toBeFocused();
  } finally {
    await room.cleanup();
  }
});

test("TC-ENTRY-001-04 금칙어 닉네임 → 서버 호출 없이 안내, 입력 유지", async ({ page }) => {
  await open(page, "/new");
  await nick(page).fill("시 발");
  await over(page).check();
  await expect(submit(page, "트리 만들기")).toBeEnabled();
  const reqs = supabaseRequests(page);
  await submit(page, "트리 만들기").click();
  await expect(alert(page, COPY.banned)).toBeVisible();
  await expect(nick(page)).toHaveValue("시 발");
  expect(reqs).toEqual([]);
});

test("TC-ENTRY-002-01·003-01·003-03·004-01 방 만들기: 세션 생성 후 RPC, 트리 화면과 재입장 안내, 연령 확인 기록, 세션 있으면 위젯 없음", async ({ page }) => {
  await open(page, "/new");
  // 테스트 사이트 키 위젯은 iframe 없이 응답 입력칸만 그린다(실측)
  await expect(page.locator("input[name='cf-turnstile-response']")).toBeAttached();
  const order: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/auth/v1/signup")) order.push("signup");
    if (r.url().includes("/rpc/create_room")) order.push("create_room");
  });
  const name = `만${tag()}`;
  await nick(page).fill(name);
  await over(page).check();
  await submit(page, "트리 만들기").click();
  await expect(page).toHaveURL(/\/t\/[1-9A-Za-z]{12}$/);
  expect(order).toEqual(["signup", "create_room"]);
  await expect(page.getByRole("dialog", { name: "내 재입장 링크" })).toBeVisible();
  const code = page.url().split("/t/")[1];
  const rows = await participants(code);
  expect(rows).toHaveLength(1);
  expect(rows[0].nickname).toBe(name);
  expect(rows[0].age_confirmed_at).not.toBeNull();

  await page.goto("/new");
  // 입력 활성 = 세션 확인 완료. 그 뒤에도 위젯이 없어야 한다(확인 전에 검사하면 헛통과)
  await expect(nick(page)).toBeEnabled();
  await expect(page.locator("input[name='cf-turnstile-response']")).toHaveCount(0);
});

test("TC-ENTRY-002-02 \"미만\" 선택 제출 → 안내, 네트워크 요청 0건", async ({ page }) => {
  await open(page, "/new");
  await page.getByLabel("아니요, 만 14세 미만이에요").check();
  const reqs = supabaseRequests(page);
  await submit(page, "트리 만들기").click();
  await expect(page.getByRole("status")).toHaveText(COPY.under);
  expect(reqs).toEqual([]);
});

test("TC-ENTRY-003-02 봇 방지 위젯 실패 → 안내, 닉네임·연령 유지", async ({ page }) => {
  // 사이트 키는 env로 고정이라 실패 키 대신 Turnstile 스크립트 요청을 막아 위젯 실패를 만든다
  await page.route("https://challenges.cloudflare.com/**", (r) => r.abort());
  await open(page, "/new");
  await nick(page).fill("눈송이");
  await over(page).check();
  await expect(alert(page, COPY.auth)).toBeVisible();
  await expect(submit(page, "트리 만들기")).toBeDisabled();
  await expect(nick(page)).toHaveValue("눈송이");
  await expect(over(page)).toBeChecked();
});

test("TC-ENTRY-003-02 Auth 거부(captcha_failed) → 안내, 닉네임·연령 유지", async ({ page }) => {
  await page.route("**/auth/v1/signup", (r) =>
    r.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify({ code: 400, error_code: "captcha_failed", msg: "captcha protection: request disallowed" }) }),
  );
  await open(page, "/new");
  await nick(page).fill("눈송이");
  await over(page).check();
  await submit(page, "트리 만들기").click();
  await expect(alert(page, COPY.auth)).toBeVisible();
  await expect(nick(page)).toHaveValue("눈송이");
  await expect(over(page)).toBeChecked();
});

test("TC-ENTRY-004-02·04 빈도 초과·서버 오류 → 대응 문구, 입력 유지", async ({ page }) => {
  let body = { message: "ERR-RATE-001", code: "P0001" };
  await page.route("**/rpc/create_room", (r) => r.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify(body) }));
  await open(page, "/new");
  await nick(page).fill("눈송이");
  await over(page).check();
  await submit(page, "트리 만들기").click();
  await expect(alert(page, COPY.rate)).toBeVisible();
  await expect(nick(page)).toHaveValue("눈송이");

  body = { message: "unexpected", code: "XX000" };
  await submit(page, "트리 만들기").click();
  await expect(alert(page, COPY.sys)).toBeVisible();
  await expect(nick(page)).toHaveValue("눈송이");
});

test("TC-ENTRY-004-03 오프라인 제출 → 연결 안내, 입력 유지, 연결 후 성공", async ({ page, context }) => {
  await open(page, "/new");
  await nick(page).fill(`오${tag()}`);
  await over(page).check();
  await expect(submit(page, "트리 만들기")).toBeEnabled();
  await context.setOffline(true);
  await submit(page, "트리 만들기").click();
  await expect(alert(page, COPY.net)).toBeVisible();
  await expect(over(page)).toBeChecked();
  await context.setOffline(false);
  await expect(submit(page, "트리 만들기")).toBeEnabled({ timeout: 15_000 });
  await submit(page, "트리 만들기").click();
  await expect(page).toHaveURL(/\/t\/[1-9A-Za-z]{12}$/);
});

test("TC-ENTRY-004-05 시즌 종료 후 /new → /", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2027-02-01T00:00:00+09:00"));
  await page.goto("/new");
  await expect(page).toHaveURL(/\/$/);
});

test("TC-ENTRY-005-01·006-01 초대 링크 참여: 안내 2종, 제출 전 방 내용 없음, 참여 후 참여자 2명", async ({ page }) => {
  const room = await seedRoom(1);
  try {
    await open(page, `/t/${room.code}`);
    await expect(page.getByRole("heading", { name: "친구가 트리 꾸미기에 초대했어요" })).toBeVisible();
    await expect(page.getByText("남은 자리")).toBeVisible();
    await expect(page.getByText("4명")).toBeVisible();
    await expect(page.getByText(COPY.sameBrowser, { exact: false })).toBeVisible();
    await expect(page.getByText(COPY.already)).toBeVisible();
    await expect(page.locator("body")).not.toContainText(room.nicknames[0]);
    await expect(page.getByRole("img", { name: /크리스마스 트리/ })).toHaveCount(0);

    await nick(page).fill(`참${tag()}`);
    await over(page).check();
    await submit(page, "참여하기").click();
    await expect(treeReady(page)).toBeVisible();
    expect(await participants(room.code)).toHaveLength(2);
  } finally {
    await room.cleanup();
  }
});

test("TC-ENTRY-005-02 입력 중 마감 → 정원 마감 안내, 행 없음", async ({ page }) => {
  const room = await seedRoom(4);
  const fifth: string[] = [];
  try {
    await open(page, `/t/${room.code}`);
    await nick(page).fill(`늦${tag()}`);
    await over(page).check();
    await expect(submit(page, "참여하기")).toBeEnabled();
    fifth.push((await joinAs(room.code, `다${tag()}`)).userId);
    await submit(page, "참여하기").click();
    await expect(page.getByRole("heading", { name: "이 트리는 자리가 다 찼어요" })).toBeVisible();
    expect(await participants(room.code)).toHaveLength(5);
  } finally {
    await room.cleanup();
    await cleanupUsers(fifth);
  }
});

test("TC-ENTRY-005-03 4명 방에 2명 동시 제출 → 1명만 성공", async ({ browser }) => {
  const room = await seedRoom(4);
  const contexts: BrowserContext[] = [];
  try {
    const pages = await Promise.all(
      [0, 1].map(async () => {
        const ctx = await browser.newContext();
        contexts.push(ctx);
        const p = await ctx.newPage();
        await open(p, `/t/${room.code}`);
        await nick(p).fill(`동${tag()}`);
        await over(p).check();
        await expect(submit(p, "참여하기")).toBeEnabled();
        return p;
      }),
    );
    await Promise.all(pages.map((p) => submit(p, "참여하기").click()));
    const results = await Promise.all(
      pages.map((p) =>
        Promise.race([
          treeReady(p).waitFor().then(() => "joined"),
          p.getByRole("heading", { name: "이 트리는 자리가 다 찼어요" }).waitFor().then(() => "full"),
        ]),
      ),
    );
    expect(results.sort()).toEqual(["full", "joined"]);
    expect(await participants(room.code)).toHaveLength(5);
  } finally {
    const ids = await Promise.all(contexts.flatMap((c) => c.pages().map((p) => browserUserId(p))));
    await room.cleanup();
    await cleanupUsers(ids);
    await Promise.all(contexts.map((c) => c.close()));
  }
});

test("TC-ENTRY-005-04 기존 참여자 세션의 join_room → already_member, 수 불변", async () => {
  const room = await seedRoom(1);
  const second = await joinAs(room.code, `둘${tag()}`);
  try {
    const { data, error } = await second.client.rpc("join_room", { p_code: room.code, p_nickname: "아무거나", p_age_confirmed: true });
    expect(error).toBeNull();
    expect(data.already_member).toBe(true);
    expect(await participants(room.code)).toHaveLength(2);
  } finally {
    await room.cleanup();
    await cleanupUsers([second.userId]);
  }
});

test("TC-ENTRY-005-05 참여 모드 빈도 초과·오프라인 → 입력 유지", async ({ page, context }) => {
  const room = await seedRoom(1);
  try {
    await page.route("**/rpc/join_room", (r) =>
      r.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify({ message: "ERR-RATE-001", code: "P0001" }) }),
    );
    await open(page, `/t/${room.code}`);
    await nick(page).fill("눈송이");
    await over(page).check();
    await submit(page, "참여하기").click();
    await expect(alert(page, COPY.rate)).toBeVisible();
    await expect(nick(page)).toHaveValue("눈송이");

    await context.setOffline(true);
    await submit(page, "참여하기").click();
    await expect(alert(page, COPY.net)).toBeVisible();
    await expect(nick(page)).toHaveValue("눈송이");
    await context.setOffline(false);
  } finally {
    await room.cleanup();
  }
});

test("TC-ENTRY-007-01·04·05 재입장: 5명 방에서도 같은 참여자로, 수 불변, 주소에서 토큰 제거", async ({ page }) => {
  const room = await seedRoom(5);
  try {
    await open(page, `/t/${room.code}#k=${room.tokens[1]}`);
    await expect(page.getByRole("heading", { name: "내 재입장 링크로 들어가요" })).toBeVisible();
    expect(page.url()).not.toContain("#k=");
    expect(page.url()).not.toContain(room.tokens[1]);
    await submit(page, "나로 들어가기").click();
    await expect(treeReady(page)).toBeVisible();
    expect(await participants(room.code)).toHaveLength(5);
  } finally {
    await room.cleanup();
  }
});

test("TC-ENTRY-007-02 잘못된 토큰 → 안내", async ({ page }) => {
  const room = await seedRoom(1);
  try {
    await open(page, `/t/${room.code}#k=not-a-valid-token`);
    await submit(page, "나로 들어가기").click();
    await expect(alert(page, COPY.reentryBad)).toBeVisible();
  } finally {
    await room.cleanup();
  }
});

test("TC-ENTRY-007-03·06 같은 탭 해시 변경 → 토큰 제거 후 재입장, 다른 참여자면 안내", async ({ page }) => {
  const room = await seedRoom(1);
  try {
    await open(page, `/t/${room.code}`);
    await nick(page).fill(`탭${tag()}`);
    await over(page).check();
    await submit(page, "참여하기").click();
    await expect(treeReady(page)).toBeVisible();

    await page.evaluate((t) => {
      location.hash = `k=${t}`;
    }, room.tokens[0]);
    await expect(page.getByRole("heading", { name: "내 재입장 링크로 들어가요" })).toBeVisible();
    expect(page.url()).not.toContain(room.tokens[0]);
    await submit(page, "나로 들어가기").click();
    await expect(alert(page, COPY.otherMember)).toBeVisible();
  } finally {
    await room.cleanup();
  }
});
