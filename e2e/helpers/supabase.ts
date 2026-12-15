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

export type SeededRoom = { code: string; nicknames: string[]; cleanup: () => Promise<void> };

// 참여자 n명인 방을 만든다. 닉네임은 응답 검사(TC-GATE-001-01)에 쓰도록 고유한 값으로 만든다.
export async function seedRoom(n: number): Promise<SeededRoom> {
  const tag = Math.random().toString(36).slice(2, 6);
  const nicknames = Array.from({ length: n }, (_, i) => `e2e${tag}${i}`);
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
    }
  } catch (e) {
    await cleanup(code, userIds);
    throw e;
  }
  return { code, nicknames, cleanup: () => cleanup(code, userIds) };
}

async function cleanup(code: string, userIds: string[]) {
  if (code) await admin.from("rooms").delete().eq("code", code);
  for (const id of userIds) await admin.auth.admin.deleteUser(id);
}
