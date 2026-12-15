"use client";

import { useEffect, useState } from "react";
import { PrimaryLink } from "@/components/PrimaryLink";
import { TreeArt } from "@/components/TreeArt";
import { seasonPhase, useSeasonPhase } from "@/lib/season";
import { supabase } from "@/lib/supabase";

type Gate = {
  status: "open" | "full" | "not_found" | "season_ended";
  remaining_seats: number | null;
  is_member: boolean;
};
type View = "loading" | "error" | "ended" | "full" | "not_found" | "enter";

function toView(g: Gate): View {
  if (g.status === "season_ended") return "ended";
  if (g.is_member || g.status === "open") return "enter";
  return g.status;
}

// SCR-005. 방 내용은 받지 않는다: get_room_gate는 상태·남은 자리·참여 여부만 돌려준다(BR-003).
export function RoomGate({ code }: { code: string }) {
  const phase = useSeasonPhase();
  const [view, setView] = useState<View>("loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    // REQ-GATE-002: 시즌 종료 후에는 게이트 조회를 하지 않는다. phase는 하이드레이션 첫 렌더에서
    // 서버 스냅샷("open")이라 그 값으로 판단하면 요청이 한 번 나간다(E2E TC-GATE-002-01로 재현). 기기 시계를 직접 읽는다.
    if (seasonPhase(new Date()) === "ended") return;
    let cancelled = false;
    supabase.rpc("get_room_gate", { p_code: code }).then(({ data, error }) => {
      if (cancelled) return;
      setView(error || !data ? "error" : toView(data as Gate));
    });
    return () => {
      cancelled = true;
    };
    // phase는 deps에 넣지 않는다: 하이드레이션 때 "open"→"notice"로 바뀌며 조회가 2번 나가게 된다(SCR-005 §8.4 "1회").
  }, [code, attempt]);

  const shown: View = phase === "ended" ? "ended" : view;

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
        {/* 2-3(SCR-002 입장)·2-4(SCR-003 꾸미기)에서 이 자리를 교체한다 */}
        {shown === "enter" && <p className="text-body-md text-ink-soft">입장 화면 준비 중</p>}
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
