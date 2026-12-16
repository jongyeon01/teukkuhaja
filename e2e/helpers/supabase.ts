import { execFileSync } from "node:child_process";
import { createClient } from "@supabase/supabase-js";

// 로컬 Supabase(`npx supabase start`) 값을 실행 중인 스택에서 읽는다. 스택을 다시 만들면 키가 바뀔 수 있고,
// 공개 저장소에 sb_secret_ 형식 문자열을 두지 않기 위해서다.
const status = JSON.parse(execFileSync("npx", ["supabase", "status", "-o", "json"], { encoding: "utf8" })) as Record<string, string>;
const URL = status.API_URL;
const PUBLISHABLE_KEY = status.PUBLISHABLE_KEY;
const SECRET_KEY = status.SECRET_KEY;
// 로컬 captcha는 Cloudflare 테스트 비밀 키라 이 더미 토큰을 통과시킨다(supabase/config.jsonc)
const CAPTCHA_TOKEN = "XXXX.DUMMY.TOKEN.XXXX";

const admin = createClient(URL, SECRET_KEY, { auth: { persistSession: false, autoRefreshToken: false } });

async function anonClient() {
  const c = createClient(URL, PUBLISHABLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await c.auth.signInAnonymously({ options: { captchaToken: CAPTCHA_TOKEN } });
  if (error || !data.user) throw error ?? new Error("anonymous sign-in failed");
  return { client: c, userId: data.user.id };
}

export type SeededRoom = { code: string; nicknames: string[]; tokens: string[]; cleanup: () => Promise<void> };

// 참여자 n명인 방을 만든다. 닉네임은 응답 검사(TC-GATE-001-01)에 쓰도록 고유한 값으로 만든다.
export async function seedRoom(n: number, names: string[] = []): Promise<SeededRoom> {
  const tag = Math.random().toString(36).slice(2, 6);
  const nicknames = Array.from({ length: n }, (_, i) => names[i] ?? `e2e${tag}${i}`);
  const tokens: string[] = [];
  const userIds: string[] = [];
  let code = "";
  try {
    for (const [i, nickname] of nicknames.entries()) {
      const { client, userId } = await anonClient();
      userIds.push(userId);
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
  return { code, nicknames, tokens, cleanup: () => cleanup(code, userIds) };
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
