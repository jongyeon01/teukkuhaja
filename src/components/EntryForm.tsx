"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { Turnstile } from "@/components/Turnstile";
import { checkBanned } from "@/lib/banned";
import { track } from "@/lib/analytics";
import { ERROR_COPY, authErrorCode, rpcErrorCode } from "@/lib/errors";
import { supabase } from "@/lib/supabase";
import { graphemeLength, trimText } from "@/lib/text";

export type EntryMode = "create" | "join" | "reentry";

const TITLE: Record<EntryMode, string> = {
  create: "닉네임을 정해 주세요",
  join: "친구가 트리 꾸미기에 초대했어요",
  reentry: "내 재입장 링크로 들어가요",
};
const SUBMIT: Record<EntryMode, string> = { create: "트리 만들기", join: "참여하기", reentry: "나로 들어가기" };
const NICK_MAX = 10;

type Props = {
  mode: EntryMode;
  code?: string;
  remaining?: number | null;
  token?: string;
  onEntered: (roomCode: string) => void;
  onFull?: () => void;
  // 트리 화면에서 세션이 해제돼 돌아온 경우의 안내(CPY-AUTH-102)
  notice?: string;
};

// SCR-002 입장. 서버 판정이 기준이고(BR-004·005·007·012) 여기서는 즉시 피드백과 불필요한 호출 차단만 한다.
export function EntryForm({ mode, code, remaining, token, onEntered, onFull, notice }: Props) {
  const ids = useId();
  const nickRef = useRef<HTMLInputElement>(null);
  const [nick, setNick] = useState("");
  const [age, setAge] = useState<"over" | "under" | null>(null);
  const [hasSession, setHasSession] = useState<boolean | null>(null);
  const [captcha, setCaptcha] = useState<string | null>(null);
  const [widgetKey, setWidgetKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [underAge, setUnderAge] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setHasSession(!!data.session));
  }, []);

  // 세션 확인(effect)이 끝났다 = 하이드레이션 완료. 그 전 입력은 하이드레이션 때 사라지므로 입력을 잠근다(E2E로 재현).
  const ready = hasSession !== null;
  const locked = !ready || busy;
  const needsProfile = mode !== "reentry";
  const nickname = trimText(nick);
  const nickLen = graphemeLength(nickname);
  const nickValid = nickLen >= 1 && nickLen <= NICK_MAX;
  const showNickError = needsProfile && nick !== "" && !nickValid;
  const authReady = hasSession === true || (hasSession === false && captcha !== null);
  const canSubmit =
    !busy && (age === "under" ? true : authReady && (!needsProfile || (nickValid && age === "over")));

  // REQ-ENTRY-001/AC-3: 중복이면 닉네임에 포커스. 제출 중에는 입력이 잠겨 있어 잠금이 풀린 뒤 옮긴다.
  useEffect(() => {
    if (error === "ERR-JOIN-002" && !busy) nickRef.current?.focus();
  }, [error, busy]);

  function fail(code: string) {
    setError(code);
  }
  // 입력을 고치면 입력 관련 오류만 지운다. 봇 방지 실패는 입력과 무관해 새 토큰이 올 때까지 남긴다.
  const clearInputError = () => setError((e) => (e === "ERR-AUTH-001" ? e : null));

  async function ensureSession(): Promise<boolean> {
    if (hasSession) return true;
    const { error: authError } = await supabase.auth.signInAnonymously({ options: { captchaToken: captcha ?? undefined } });
    if (authError) {
      const code = authErrorCode(authError);
      // 토큰은 1회용이라 서버에 닿은 실패면 위젯을 새로 그려 다시 받는다(REQ-ENTRY-003/AC-2).
      // 네트워크 실패는 토큰이 쓰이지 않았으므로 그대로 두어 연결 후 바로 다시 제출할 수 있게 한다(REQ-ENTRY-004/AC-3).
      if (code !== "ERR-NET-001") {
        setCaptcha(null);
        setWidgetKey((k) => k + 1);
      }
      fail(code);
      return false;
    }
    setHasSession(true);
    return true;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setError(null);
    // REQ-ENTRY-002/AC-2: "미만"은 세션 생성·RPC 없이 안내만
    if (needsProfile && age === "under") {
      setUnderAge(true);
      return;
    }
    setBusy(true);
    try {
      if (needsProfile && (await checkBanned(nickname))) return fail("ERR-JOIN-003");
      if (!(await ensureSession())) return;
      const res =
        mode === "create"
          ? await supabase.rpc("create_room", { p_nickname: nickname, p_age_confirmed: true })
          : mode === "join"
            ? await supabase.rpc("join_room", { p_code: code, p_nickname: nickname, p_age_confirmed: true })
            : await supabase.rpc("claim_reentry", { p_code: code, p_token: token });
      if (res.error) {
        const c = rpcErrorCode(res.error, res.status);
        if (c === "ERR-ROOM-002" && onFull) return onFull();
        return fail(c);
      }
      const roomCode = mode === "create" ? res.data.room_code : code!;
      // REQ-TREE-001/AC-4: 새로 참여해 토큰을 받은 첫 진입에만 트리 화면이 재입장 링크 패널을 연다.
      // 이미 참여자였던 join(already_member)은 토큰이 null이라 표시하지 않는다
      if (res.data.reentry_token) sessionStorage.setItem(`tk:first:${roomCode}`, "1");
      // EVT-ROOM-001. 트리 화면(/t/…)에서는 GA4를 보내지 않으므로 참여(EVT-ROOM-002)는 세지 않는다(src/lib/analytics.ts)
      if (mode === "create") track("room_created");
      onEntered(roomCode);
    } finally {
      setBusy(false);
    }
  }

  if (underAge) {
    return (
      <main className="mx-auto flex w-full max-w-[480px] flex-1 flex-col items-center justify-center gap-6 px-6 pb-8 text-center">
        <p role="status" className="bg-note px-5 py-4 text-body-lg shadow-note">
          만 14세 미만은 이용할 수 없어요.
        </p>
        <Link href="/privacy" className="inline-flex min-h-11 items-center text-body-sm text-ink-soft underline">
          개인정보 처리방침
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-[480px] flex-1 flex-col px-6 pt-1">
      {/* REQ-MEAS-003 ③: 닉네임 입력을 Clarity 녹화에서 가린다 */}
      <form onSubmit={submit} noValidate className="flex flex-1 flex-col gap-6" aria-busy={busy} data-clarity-mask="true">
        <div className="flex items-center justify-between gap-4">
          <h1 className="font-hand text-headline text-[clamp(30px,3vw,36px)]">{TITLE[mode]}</h1>
          {mode === "join" && remaining != null && (
            <div className="flex size-[76px] shrink-0 -rotate-8 flex-col items-center justify-center rounded-full bg-primary text-center text-caption text-on-primary shadow-sticker">
              남은 자리
              <span className="font-hand text-[24px] leading-none font-bold">{remaining}명</span>
            </div>
          )}
        </div>

        {notice && (
          <p role="status" className="bg-note px-4 py-3 text-body-md shadow-note">
            {notice}
          </p>
        )}

        {needsProfile && (
          <>
            <div className="flex flex-col gap-2">
              <label htmlFor={`${ids}-nick`} className="text-label">
                닉네임
              </label>
              <input
                ref={nickRef}
                id={`${ids}-nick`}
                type="text"
                autoComplete="off"
                value={nick}
                disabled={locked}
                onChange={(e) => {
                  setNick(e.target.value);
                  clearInputError();
                }}
                aria-invalid={showNickError}
                aria-describedby={`${ids}-nick-hint`}
                className="h-[52px] rounded-md border-[1.5px] border-ink bg-surface px-4 text-[17px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:opacity-60"
              />
              <div className="flex justify-between gap-3 text-body-sm text-ink-soft">
                <span id={`${ids}-nick-hint`} aria-live="polite">
                  {showNickError ? (
                    <span className="text-ink">닉네임은 1~10자로 정해 주세요.</span>
                  ) : (
                    "별명 1~10자 (실명 대신 별명을 써 주세요)"
                  )}
                </span>
                <span aria-hidden>
                  {nickLen}/{NICK_MAX}
                </span>
              </div>
            </div>

            <fieldset className="flex flex-col gap-2.5" disabled={locked}>
              <legend className="mb-2.5 text-label">만 14세 이상인가요?</legend>
              {(
                [
                  ["over", "네, 만 14세 이상이에요"],
                  ["under", "아니요, 만 14세 미만이에요"],
                ] as const
              ).map(([value, label]) => (
                <label
                  key={value}
                  className="flex min-h-[52px] cursor-pointer items-center gap-3 rounded-md border-[1.5px] border-line bg-surface px-4 text-body-md has-[:checked]:border-ink has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ink"
                >
                  <input
                    type="radio"
                    name={`${ids}-age`}
                    value={value}
                    checked={age === value}
                    onChange={() => {
                      setAge(value);
                      clearInputError();
                    }}
                    className="size-5 accent-primary"
                  />
                  {label}
                </label>
              ))}
            </fieldset>

            <p className="text-body-sm text-ink-soft">
              다음에도 이 브라우저로 열면 바로 들어와요. 다른 기기에서는 들어온 뒤 받는 &apos;내 재입장 링크&apos;를 써 주세요.
            </p>
          </>
        )}

        {mode === "join" && (
          <details className="text-body-sm text-ink-soft">
            <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold text-ink">이미 참여했나요?</summary>
            <p className="mt-1.5">
              처음 들어온 기기에서 &apos;내 재입장 링크&apos;를 복사해 이 기기에서 열어 주세요. 새로 참여하면 자리가 하나 더 줄어요.
            </p>
          </details>
        )}

        {hasSession === false && (
          <Turnstile
            key={widgetKey}
            onToken={(t) => {
              setCaptcha(t);
              if (t) setError((e) => (e === "ERR-AUTH-001" ? null : e));
            }}
            onError={() => setError("ERR-AUTH-001")}
          />
        )}

        <div className="sticky bottom-[var(--consent-h,0px)] mt-auto flex flex-col gap-3 border-t-[1.5px] border-dashed border-line bg-paper pt-3.5 pb-6">
          {/* 내용이 바뀔 때 읽히도록 항상 렌더링한다(display:none이던 영역은 일부 스크린리더가 읽지 않음) */}
          <p role="alert" className="text-center text-body-md">
            {error ? ERROR_COPY[error] : ""}
          </p>
          <button
            type="submit"
            disabled={!canSubmit}
            className="flex h-14 w-full items-center justify-center rounded-xl bg-primary font-hand text-button text-on-primary shadow-sticker focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink disabled:cursor-not-allowed disabled:opacity-45"
          >
            {SUBMIT[mode]}
          </button>
          <Link href="/privacy" className="mx-auto inline-flex min-h-11 items-center text-body-sm text-ink-soft underline">
            개인정보 처리방침
          </Link>
        </div>
      </form>
    </main>
  );
}
