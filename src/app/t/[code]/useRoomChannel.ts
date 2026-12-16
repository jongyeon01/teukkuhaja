"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";

export type Conn = "connecting" | "live" | "lost";
export type Cursor = { x: number; y: number; at: number };
// DB 이벤트는 "이 id를 다시 읽어라"는 신호로만 받는다. payload 값은 화면에 쓰지 않는다(아래 설명)
export type RoomEvents = {
  ornamentChanged: (id: string) => void;
  ornamentRemoved: (id: string) => void;
  lightsChanged: () => void;
  participantsChanged: () => void;
  // 첫 구독(조용히) 또는 끊겼다 다시 연결됨(안내와 함께)에 서버 상태 전체를 다시 읽는다(REQ-TREE-005/AC-3)
  resync: (afterLoss: boolean) => void;
};

// 커서 전송 간격(BR-012 초당 최대 2회)
const CURSOR_MS = 500;
const isUnit = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1;
const idOf = (payload: unknown) => {
  const id = (payload as { id?: unknown } | null)?.id;
  return typeof id === "string" && id.length <= 64 ? id : null;
};

// 방 채널 room:{id}(PRD 09 Realtime). 송신 정책은 방 참여자면 이벤트 이름과 관계없이 broadcast를 허용하고
// 권한은 채널 참가 때 한 번만 검사한다(BL-001 #5). 그래서 참여자 누구나 ornament_upsert 같은 이벤트를 흉내 낼 수 있다.
// 화면은 payload를 믿지 않는다: DB 이벤트는 id만 꺼내 RLS를 거친 테이블에서 다시 읽고, Presence·커서는
// DB 참여자 id와 숫자만 받는다. 닉네임은 항상 DB participants 값으로 그린다(BL-001 #6).
export function useRoomChannel(roomId: string | null, me: string, participantIds: Set<string>, events: RoomEvents) {
  const [conn, setConn] = useState<Conn>("connecting");
  const [present, setPresent] = useState<string[]>([]);
  const [cursors, setCursors] = useState<Record<string, Cursor>>({});
  const chRef = useRef<RealtimeChannel | null>(null);
  const connRef = useRef<Conn>("connecting");
  const eventsRef = useRef(events);
  const idsRef = useRef(participantIds);
  useEffect(() => {
    eventsRef.current = events;
    idsRef.current = participantIds;
  });

  useEffect(() => {
    if (!roomId || !me) return;
    let cancelled = false;
    let ch: RealtimeChannel | null = null;
    const topic = `room:${roomId}`;
    const set = (c: Conn) => {
      const prev = connRef.current;
      connRef.current = c;
      setConn(c);
      if (c === "live" && prev !== "live") eventsRef.current.resync(prev === "lost");
    };
    const onOffline = () => set("lost");
    // 브라우저 오프라인이 열린 소켓을 끊지 않았으면 구독 콜백이 다시 오지 않는다. 채널이 살아 있으면 바로 복귀한다
    const onOnline = () => {
      if (ch?.state === "joined") set("live");
    };
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);

    (async () => {
      // 개발 모드 StrictMode는 마운트→정리→재마운트를 한다. channel()은 같은 topic이 남아 있으면 그 객체를
      // 돌려주므로(realtime-js 2.120.1 RealtimeClient.channel) 닫히는 중인 채널을 받지 않게 먼저 지운다
      for (const c of supabase.getChannels()) if (c.topic === `realtime:${topic}`) await supabase.removeChannel(c);
      try {
        await supabase.realtime.setAuth();
      } catch {
        if (!cancelled) set("lost");
        return;
      }
      if (cancelled) return;
      ch = supabase.channel(topic, { config: { private: true, presence: { key: me } } });
      chRef.current = ch;
      const c = ch;
      c.on("broadcast", { event: "ornament_upsert" }, ({ payload }) => {
        const id = idOf(payload);
        if (id) eventsRef.current.ornamentChanged(id);
      })
        .on("broadcast", { event: "ornament_delete" }, ({ payload }) => {
          const id = idOf(payload);
          if (id) eventsRef.current.ornamentRemoved(id);
        })
        .on("broadcast", { event: "lights" }, () => eventsRef.current.lightsChanged())
        .on("broadcast", { event: "participant_joined" }, () => eventsRef.current.participantsChanged())
        .on("broadcast", { event: "cursor" }, ({ payload }) => {
          const { p, x, y } = (payload ?? {}) as { p?: unknown; x?: unknown; y?: unknown };
          if (typeof p !== "string" || p === me || !idsRef.current.has(p) || !isUnit(x) || !isUnit(y)) return;
          setCursors((cs) => ({ ...cs, [p]: { x, y, at: Date.now() } }));
        })
        .on("presence", { event: "sync" }, () => {
          const keys = Object.keys(c.presenceState()).filter((k) => k.length <= 64);
          setPresent(keys);
          // 나간 참여자의 커서는 지운다
          setCursors((cs) => Object.fromEntries(Object.entries(cs).filter(([k]) => keys.includes(k))));
        })
        .subscribe((status) => {
          if (cancelled) return;
          if (status === "SUBSCRIBED") {
            void c.track({}).catch(() => {});
            set(navigator.onLine ? "live" : "lost");
          } else if (connRef.current === "live" || status !== "CLOSED") {
            set("lost");
          }
        });
    })();

    return () => {
      cancelled = true;
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
      chRef.current = null;
      connRef.current = "connecting";
      if (ch) void supabase.removeChannel(ch);
    };
  }, [roomId, me]);

  // 움직이는 동안 0.5초에 1번 이하로 보내고, 마지막 위치는 뒤늦게라도 1번 보낸다. 탭이 가려지면 보내지 않는다(§11 #4)
  const last = useRef(0);
  const pending = useRef<{ x: number; y: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flush = useCallback(() => {
    timer.current = null;
    const p = pending.current;
    const ch = chRef.current;
    pending.current = null;
    // 소켓이 막 끊긴 순간에는 conn이 아직 live일 수 있다. 그때 send()는 REST로 대신 보내며 경고를 남기므로 채널 상태도 본다
    if (!p || !ch || ch.state !== "joined" || connRef.current !== "live" || document.hidden) return;
    last.current = Date.now();
    ch.send({ type: "broadcast", event: "cursor", payload: { p: me, x: p.x, y: p.y } }).catch(() => {});
  }, [me]);
  const sendCursor = useCallback(
    (x: number, y: number) => {
      pending.current = { x, y };
      if (timer.current) return;
      const wait = Math.max(0, last.current + CURSOR_MS - Date.now());
      timer.current = setTimeout(flush, wait);
    },
    [flush],
  );
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  return { conn, present, cursors, sendCursor };
}
