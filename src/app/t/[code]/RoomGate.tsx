"use client";

import { useCallback, useEffect, useState } from "react";
import { EntryForm } from "@/components/EntryForm";
import { PrimaryLink } from "@/components/PrimaryLink";
import { SiteHeader } from "@/components/SiteHeader";
import { TreeArt } from "@/components/TreeArt";
import { ERROR_COPY } from "@/lib/errors";
import { seasonPhase, useSeasonPhase } from "@/lib/season";
import { supabase } from "@/lib/supabase";
import { TreeRoom, memberKey } from "./TreeRoom";

type Gate = {
  status: "open" | "full" | "not_found" | "season_ended";
  remaining_seats: number | null;
  is_member: boolean;
};
type View = "loading" | "error" | "ended" | "full" | "not_found" | "join" | "member";

function toView(g: Gate): View {
  if (g.status === "season_ended") return "ended";
  if (g.is_member) return "member";
  if (g.status === "open") return "join";
  return g.status;
}

// 재입장 토큰(#k=)을 읽고 곧바로 주소에서 지운다(REQ-ENTRY-007/AC-5·AC-6, 분석 도구·기록에 남기지 않기 위해).
function takeReentryToken(): string | null {
  const k = new URLSearchParams(window.location.hash.slice(1)).get("k");
  if (k) history.replaceState(history.state, "", window.location.pathname + window.location.search);
  return k;
}

// /t/[code] 화면 결정(PRD 06): 시즌 종료 → 재입장 토큰 → get_room_gate 결과.
// 방 내용은 받지 않는다: get_room_gate는 상태·남은 자리·참여 여부만 돌려준다(BR-003).
export function RoomGate({ code }: { code: string }) {
  const phase = useSeasonPhase();
  const [view, setView] = useState<View>("loading");
  const [remaining, setRemaining] = useState<number | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  // REQ-TREE-009/AC-4: 트리 화면에서 세션 해제(ERR-AUTH-002)로 나온 경우. 게이트 결과(참여·마감)와 무관하게 안내를 남긴다
  const [authLost, setAuthLost] = useState(false);

  useEffect(() => {
    const onHash = () => {
      const k = takeReentryToken();
      if (k) setToken(k);
    };
    onHash();
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    // REQ-GATE-002: 시즌 종료 후에는 게이트 조회를 하지 않는다. phase는 하이드레이션 첫 렌더에서
    // 서버 스냅샷("open")이라 그 값으로 판단하면 요청이 한 번 나간다(E2E TC-GATE-002-01로 재현). 기기 시계를 직접 읽는다.
    if (seasonPhase(new Date()) === "ended") return;
    let cancelled = false;
    supabase.rpc("get_room_gate", { p_code: code }).then(({ data, error }) => {
      if (cancelled) return;
      if (error || !data) return setView("error");
      const g = data as Gate;
      // REQ-TREE-009/AC-4 새로고침 경로: 이 브라우저가 참여자였는데 이제 아니면(재발급으로 연결 해제) 해제 안내를 띄운다.
      // 게이트는 참여 여부만 알려 주고 해제 사실은 모르므로, 트리 화면이 열렸던 기록(memberKey)으로 판단한다
      if (!g.is_member && g.status !== "season_ended" && localStorage.getItem(memberKey(code))) {
        localStorage.removeItem(memberKey(code));
        setAuthLost(true);
      }
      setRemaining(g.remaining_seats);
      setView(toView(g));
    });
    return () => {
      cancelled = true;
    };
    // phase는 deps에 넣지 않는다: 하이드레이션 때 "open"→"notice"로 바뀌며 조회가 2번 나가게 된다(SCR-005 §8.4 "1회").
  }, [code, attempt]);

  const shown: View = phase === "ended" ? "ended" : view;
  const entered = () => {
    setToken(null);
    setAuthLost(false);
    setView("loading");
    setAttempt((n) => n + 1);
  };
  const leave = useCallback((errorId: string) => {
    if (errorId === "ERR-ROOM-003") return setView("ended");
    setAuthLost(true);
    setView("loading");
    setAttempt((n) => n + 1);
  }, []);
  const notice = authLost ? ERROR_COPY["ERR-AUTH-002"] : undefined;

  // 재입장 링크(#k=)가 있으면 참여 여부와 무관하게 재입장 화면이 먼저다(PRD 06 화면 결정 순서)
  if (shown === "member" && !token) return <TreeRoom code={code} onLeave={leave} />;
  return (
    <>
      <SiteHeader />
      {gateView()}
    </>
  );

  function gateView() {
    if (shown !== "ended" && token) {
      return <EntryForm key={token} mode="reentry" code={code} token={token} onEntered={entered} notice={notice} />;
    }
    if (shown === "join") {
      return (
        <EntryForm mode="join" code={code} remaining={remaining} onEntered={entered} onFull={() => setView("full")} notice={notice} />
      );
    }

    return (
      <main className="mx-auto flex w-full max-w-[440px] flex-1 flex-col gap-4 px-6 pb-8">
        <div className="flex flex-1 flex-col items-center justify-center gap-7 text-center">
          <div className="relative w-[220px] rotate-3">
            <TreeArt lit={shown === "full"} />
            {shown === "full" && (
              <span className="absolute -right-[22px] top-1.5 flex size-[60px] -rotate-12 items-center justify-center rounded-full bg-primary font-hand text-[24px] font-bold text-on-primary shadow-sticker">
                5/5
              </span>
            )}
          </div>
          {shown === "full" && notice && (
            <p role="status" className="bg-note px-4 py-3 text-body-md shadow-note">
              {notice}
            </p>
          )}
          {shown === "full" && (
            <div className="flex flex-col gap-2.5">
              <h1 className="font-hand text-headline">이 트리는 자리가 다 찼어요</h1>
              <p className="text-body-md text-ink-soft">
                한 트리에는 5명까지 함께할 수 있어요. 새 트리를 만들어 친구들을 불러 보세요.
              </p>
            </div>
          )}
          {shown === "not_found" && <h1 className="font-hand text-title">트리를 찾을 수 없어요. 링크를 다시 확인해 주세요.</h1>}
          {shown === "ended" && <h1 className="font-hand text-title">올해 트리 시즌이 끝났어요. 함께해 줘서 고마워요!</h1>}
          {shown === "error" && (
            <p role="alert" className="text-[17px] leading-normal">
              트리 정보를 불러오지 못했어요.
            </p>
          )}
        </div>
        {(shown === "full" || shown === "not_found") && <PrimaryLink href="/new">새 트리 만들기</PrimaryLink>}
        {shown === "error" && (
          <button
            type="button"
            onClick={() => {
              setView("loading");
              setAttempt((n) => n + 1);
            }}
            className="flex h-14 items-center justify-center rounded-lg border-[1.5px] border-ink bg-surface text-[16px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink"
          >
            다시 시도
          </button>
        )}
      </main>
    );
  }
}
