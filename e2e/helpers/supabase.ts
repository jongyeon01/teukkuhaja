import { execFileSync } from "node:child_process";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// 로컬 Supabase(`npx supabase start`) 값을 실행 중인 스택에서 읽는다. 스택을 다시 만들면 키가 바뀔 수 있고,
// 공개 저장소에 sb_secret_ 형식 문자열을 두지 않기 위해서다.
const status = JSON.parse(execFileSync("npx", ["supabase", "status", "-o", "json"], { encoding: "utf8" })) as Record<string, string>;
const URL = status.API_URL;
const PUBLISHABLE_KEY = status.PUBLISHABLE_KEY;
const SECRET_KEY = status.SECRET_KEY;
// 로컬 captcha는 Cloudflare 테스트 비밀 키라 이 더미 토큰을 통과시킨다(supabase/config.jsonc)
const CAPTCHA_TOKEN = "XXXX.DUMMY.TOKEN.XXXX";

// Node(undici)가 연결을 재사용하면 로컬 스택 요청이 매번 약 350ms, 가끔 1~3초 늦어진다. 브라우저 fetch와 curl, 연결을 닫는
// 요청은 2~10ms다(2026-12-16 측정). 테스트 쪽 쓰기 시각이 실시간 반영 지연(TC-TREE-005-01)을 가리지 않게 연결을 매번 닫는다
const closingFetch: typeof fetch = (input, init) => {
  const headers = new Headers(init?.headers);
  headers.set("Connection", "close");
  return fetch(input, { ...init, headers });
};
const OPTS = { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: closingFetch } };
const admin = createClient(URL, SECRET_KEY, OPTS);

async function anonClient() {
  const c = createClient(URL, PUBLISHABLE_KEY, OPTS);
  const { data, error } = await c.auth.signInAnonymously({ options: { captchaToken: CAPTCHA_TOKEN } });
  if (error || !data.user) throw error ?? new Error("anonymous sign-in failed");
  return { client: c, userId: data.user.id };
}

// clients[i]는 참여자 i로 로그인한 클라이언트(다른 참여자의 장식·조명 조작 재현용)
export type SeededRoom = {
  code: string;
  nicknames: string[];
  tokens: string[];
  clients: SupabaseClient[];
  cleanup: () => Promise<void>;
};

// 참여자 n명인 방을 만든다. 닉네임은 응답 검사(TC-GATE-001-01)에 쓰도록 고유한 값으로 만든다.
export async function seedRoom(n: number, names: string[] = []): Promise<SeededRoom> {
  // 숫자만 쓴다: 영문이 섞이면 "sx"·"c8" 같은 금칙어가 우연히 생겨 ERR-JOIN-003으로 시드가 실패한다(E2E 간헐 실패로 확인)
  const tag = String(Math.random()).slice(2, 6);
  const nicknames = Array.from({ length: n }, (_, i) => names[i] ?? `e2e${tag}${i}`);
  const tokens: string[] = [];
  const userIds: string[] = [];
  const clients: SupabaseClient[] = [];
  let code = "";
  try {
    for (const [i, nickname] of nicknames.entries()) {
      const { client, userId } = await anonClient();
      userIds.push(userId);
      clients.push(client);
      const { data, error } =
        i === 0
          ? await client.rpc("create_room", { p_nickname: nickname, p_age_confirmed: true })
          : await client.rpc("join_room", { p_code: code, p_nickname: nickname, p_age_confirmed: true });
      if (error) throw error;
      if (i === 0) code = data.room_code;
      tokens.push(data.reentry_token);
    }
  } catch (e) {
    await cleanup(code, userIds);
    throw e;
  }
  return { code, nicknames, tokens, clients, cleanup: () => cleanup(code, userIds) };
}

async function cleanup(code: string, userIds: string[]) {
  if (code) await admin.from("rooms").delete().eq("code", code);
  for (const id of userIds) await admin.auth.admin.deleteUser(id);
}

// 이미 있는 방에 새 익명 사용자 1명을 참여시킨다(입력 중 마감 재현 등).
export async function joinAs(code: string, nickname: string) {
  const { client, userId } = await anonClient();
  const res = await client.rpc("join_room", { p_code: code, p_nickname: nickname, p_age_confirmed: true });
  if (res.error) throw res.error;
  return { client, userId };
}

export async function participants(code: string) {
  const { data: room } = await admin.from("rooms").select("id").eq("code", code).single();
  if (!room) return [];
  const { data } = await admin.from("participants").select("nickname, age_confirmed_at").eq("room_id", room.id);
  return data ?? [];
}

// 브라우저가 만든 익명 사용자 id(supabase-js 기본 저장소 localStorage의 sb-*-auth-token)
export async function browserUserId(page: import("@playwright/test").Page): Promise<string | null> {
  return page.evaluate(() => {
    const key = Object.keys(localStorage).find((k) => k.startsWith("sb-") && k.endsWith("-auth-token"));
    return key ? (JSON.parse(localStorage.getItem(key)!).user?.id ?? null) : null;
  });
}

// 브라우저 사용자가 참여한 방과 사용자 자신을 지운다(방 FK는 on delete cascade)
export async function cleanupUsers(userIds: (string | null)[]) {
  const ids = userIds.filter((x): x is string => !!x);
  if (!ids.length) return;
  const { data } = await admin.from("participant_sessions").select("room_id").in("user_id", ids);
  const roomIds = [...new Set((data ?? []).map((r) => r.room_id))];
  if (roomIds.length) await admin.from("rooms").delete().in("id", roomIds);
  for (const id of ids) await admin.auth.admin.deleteUser(id);
}

// 서버에 저장된 방 상태(화면 표시와 비교용)
export async function roomState(code: string) {
  const { data: room } = await admin.from("rooms").select("id, lights_on, co_presence_at").eq("code", code).single();
  const { data: ornaments } = await admin.from("ornaments").select("*").eq("room_id", room!.id).order("created_at");
  const { data: people } = await admin
    .from("participants")
    .select("id, nickname, first_ornament_at")
    .eq("room_id", room!.id)
    .order("created_at");
  return {
    roomId: room!.id as string,
    lights: room!.lights_on as boolean,
    coPresenceAt: room!.co_presence_at as string | null,
    ornaments: ornaments ?? [],
    participants: people ?? [],
  };
}

// 다른 기기에서 지운 상황 재현
export async function deleteOrnamentAsAdmin(id: string) {
  await admin.from("ornaments").delete().eq("id", id);
}

// 브라우저 세션으로 RPC를 직접 부른다(화면 검증을 우회한 호출, 빈도 한도 채우기). 응답은 PostgREST 그대로
export async function rpcAsBrowser(page: import("@playwright/test").Page, fn: string, args: object, times = 1) {
  return page.evaluate(
    async ({ url, key, fn, args, times }) => {
      const k = Object.keys(localStorage).find((x) => x.startsWith("sb-") && x.endsWith("-auth-token"))!;
      const token = JSON.parse(localStorage.getItem(k)!).access_token;
      const out: { status: number; body: { message?: string } | null }[] = [];
      for (let i = 0; i < times; i++) {
        const r = await fetch(`${url}/rest/v1/rpc/${fn}`, {
          method: "POST",
          headers: { apikey: key, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body: JSON.stringify(args),
        });
        out.push({ status: r.status, body: await r.json().catch(() => null) });
      }
      return out;
    },
    { url: URL, key: PUBLISHABLE_KEY, fn, args, times },
  );
}

// 어느 방에도 참여하지 않은 익명 사용자(권한 거부 확인용)
export async function outsider() {
  return (await anonClient()).client;
}

// Node 클라이언트로 방 채널에 들어간다. 결과 상태(SUBSCRIBED·CHANNEL_ERROR 등)와 받은 broadcast를 돌려준다
export async function joinChannel(client: SupabaseClient, roomId: string) {
  await client.realtime.setAuth();
  const received: { event: string; payload: unknown }[] = [];
  const ch = client.channel(`room:${roomId}`, { config: { private: true } });
  ch.on("broadcast", { event: "*" }, (m) => received.push({ event: m.event, payload: m.payload }));
  const status = await new Promise<string>((resolve) => {
    const t = setTimeout(() => resolve("NO_RESPONSE"), 8000);
    ch.subscribe((s) => {
      if (s === "SUBSCRIBED" || s === "CHANNEL_ERROR" || s === "TIMED_OUT") {
        clearTimeout(t);
        resolve(s);
      }
    });
  });
  return { ch, status, received, leave: () => client.removeChannel(ch) };
}

// 판정 기록(result_actions) 종류 목록. 클라이언트는 이 테이블을 읽을 수 없어 관리자 키로 본다
export async function resultActions(code: string) {
  const { data: room } = await admin.from("rooms").select("id").eq("code", code).single();
  const { data } = await admin.from("result_actions").select("kind").eq("room_id", room!.id);
  return (data ?? []).map((r) => r.kind as string).sort();
}

// 출시 시각(설문 기간 시작, BR-013). 다른 테스트에 영향이 없도록 필요한 테스트 안에서만 잠깐 설정하고 null로 되돌린다
export async function setLaunchedAt(at: Date | null) {
  await admin.from("app_settings").update({ launched_at: at?.toISOString() ?? null }).eq("id", true);
}

// 장식 생성 시각을 과거로 옮긴다(설문 "첫 장식 3분 뒤" 재현)
export async function backdateOrnaments(code: string, ms: number) {
  const { data: room } = await admin.from("rooms").select("id").eq("code", code).single();
  const { data } = await admin.from("ornaments").select("id, created_at").eq("room_id", room!.id);
  for (const o of data ?? [])
    await admin.from("ornaments").update({ created_at: new Date(Date.parse(o.created_at) - ms).toISOString() }).eq("id", o.id);
}

export async function surveyResponses(code: string) {
  const { data: room } = await admin.from("rooms").select("id").eq("code", code).single();
  const { data } = await admin.from("survey_responses").select("*").eq("room_id", room!.id);
  return data ?? [];
}

// TC-ABUSE-002-01: captcha 토큰 없이 익명 로그인을 직접 호출한다. 거부 응답과 그 전후 사용자 수를 돌려준다
export async function signupWithoutCaptcha() {
  const count = async () => (await admin.auth.admin.listUsers({ perPage: 1000 })).data.users.length;
  const before = await count();
  const res = await closingFetch(`${URL}/auth/v1/signup`, {
    method: "POST",
    headers: { apikey: PUBLISHABLE_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ data: {} }),
  });
  return { status: res.status, body: (await res.json()) as { error_code?: string }, before, after: await count() };
}
