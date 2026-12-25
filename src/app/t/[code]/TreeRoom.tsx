"use client";

import { useEffect, useRef, useState } from "react";
import { SeasonNoticeBanner } from "@/app/_landing/SeasonAware";
import { ORNAMENT_KINDS, ORNAMENT_LABEL, Ornament, type OrnamentKind } from "@/components/Ornament";
import { BTN_PRIMARY, BTN_SECONDARY, Sheet, Toast } from "@/components/Sheet";
import { SiteHeader } from "@/components/SiteHeader";
import { TreeArt } from "@/components/TreeArt";
import { checkBanned } from "@/lib/banned";
import { ERROR_COPY, rpcErrorCode } from "@/lib/errors";
import { supabase } from "@/lib/supabase";
import { graphemeLength, trimText } from "@/lib/text";
import { ShareSheet } from "./ShareSheet";
import { SurveyCard, rememberFirstPlaced } from "./SurveyCard";
import { useRoomChannel } from "./useRoomChannel";

type Orn = {
  id: string;
  participant_id: string;
  kind: OrnamentKind;
  x: number;
  y: number;
  message: string | null;
  // 설문 3분 조건(BR-017 ①)에 내 장식의 가장 이른 생성 시각을 쓴다
  created_at?: string;
  // 낙관적으로 그린 임시 마커가 서버 행으로 바뀌어도 다시 마운트되지 않게(놓기 애니메이션 1회) 처음 키를 유지한다
  key?: string;
};
type Tree = { roomId: string; lights: boolean; me: string; names: Map<string, string>; orns: Orn[]; hidden: Set<string> };
type SheetKind = "message" | "delete" | "menu" | "reentry" | "hidden" | "share";

const MSG_MAX = 100;
// 친구 색: 참여 순서대로 friend-1~5(DESIGN.md)
const FRIEND = ["#F2B826", "#6FB7E8", "#F29BB8", "#8FD19E", "#C9A7F0"];
// 이 시간 넘게 움직임이 없으면 커서를 흐리게 한다(REQ-TREE-006/AC-2)
const CURSOR_IDLE_MS = 3000;
const ORN_COLS = "id, participant_id, kind, x, y, message, created_at";
// 서버 값(real)은 보낸 값과 소수 아래 자리가 조금 다르다. 내 임시 마커와 같은 장식인지 볼 때 이만큼은 같다고 본다
const SAME_POS = 1e-4;
const SUGGESTIONS = ["메리 크리스마스!", "올해도 고마웠어", "내년에도 같이 놀자", "보고 싶다!", "행복한 연말 보내"];
// 이보다 적게 움직이면 끌기가 아니라 탭으로 본다
const DRAG_PX = 6;
// 서버 쪽에서 화면을 떠나야 하는 오류: 세션 해제(BR-016) → 참여 화면, 시즌 종료 → SCR-005
const LEAVE = new Set(["ERR-AUTH-002", "ERR-ROOM-003"]);

// 이 브라우저에서 트리 화면이 열린 적이 있다는 표시. 나중에 참여자가 아니게 되면 해제 안내에 쓴다(RoomGate)
export const memberKey = (code: string) => `tk:member:${code}`;
// 도구 패널의 사용 방법 펼침 상태. 처음엔 펼쳐 두고, 사용자가 접거나 펼친 상태를 브라우저에 기억한다(방마다 조작이 같아 방 코드는 넣지 않는다)
const GUIDE_OPEN_KEY = "tk:guide-open";
const GUIDE = [
  "장식을 고르고 트리를 눌러 달아요.",
  "내 장식은 끌어서 옮기고, 눌러서 고쳐요.",
  "친구 장식을 누르면 메시지가 보여요.",
  "다 꾸몄으면 저장·공유로 이미지를 남겨요.",
];
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const toOrn = (r: Orn): Orn => ({
  id: r.id,
  participant_id: r.participant_id,
  kind: r.kind,
  x: r.x,
  y: r.y,
  message: r.message,
  created_at: r.created_at,
});

// 기울기 컬럼이 없다. id에서 정해 모든 화면에서 같은 각도로 보이게 한다(DESIGN.md -14°~+12°)
export function tilt(id: string) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) | 0;
  return (Math.abs(h) % 27) - 14;
}

async function loadTree(code: string): Promise<Tree> {
  const room = await supabase.from("rooms").select("id, lights_on").eq("code", code).maybeSingle();
  if (room.error) throw rpcErrorCode(room.error, room.status);
  // RLS로 참여자가 아니면 0행이다(재발급으로 이 기기 연결이 해제된 경우 등)
  if (!room.data) throw "ERR-AUTH-002";
  const rid = room.data.id;
  const [ps, os, hs, me] = await Promise.all([
    supabase.from("participants").select("id, nickname").eq("room_id", rid).order("created_at"),
    supabase.from("ornaments").select(ORN_COLS).eq("room_id", rid).order("created_at"),
    supabase.from("hidden_ornaments").select("ornament_id"),
    // 내 participant_id를 돌려주는 RPC가 따로 없다. join_room은 기존 참여자면 입력·연령·빈도 검사보다 먼저
    // 그 참여자를 돌려주고 아무것도 쓰지 않는다(rpc.sql join_room, pgTAP 003으로 순서 고정).
    // 참여자가 아니면 연령 미확인(ERR-JOIN-004)으로 거부되므로 세션 해제로 처리한다.
    supabase.rpc("join_room", { p_code: code, p_nickname: "", p_age_confirmed: false }),
  ]);
  for (const r of [ps, os, hs]) if (r.error) throw rpcErrorCode(r.error, r.status);
  if (me.error) {
    const c = rpcErrorCode(me.error, me.status);
    throw c === "ERR-JOIN-004" ? "ERR-AUTH-002" : c;
  }
  return {
    roomId: rid,
    lights: room.data.lights_on,
    me: me.data.participant_id,
    names: new Map(ps.data!.map((p) => [p.id, p.nickname])),
    orns: (os.data as Orn[]).map(toOrn),
    hidden: new Set(hs.data!.map((h) => h.ornament_id)),
  };
}

// SCR-003 트리 꾸미기. 쓰기는 모두 RPC이고 서버 판정이 기준이다(PRD 11). 다른 참여자의 변화는 방 채널(useRoomChannel)로 받는다.
export function TreeRoom({ code, onLeave }: { code: string; onLeave: (errorId: string) => void }) {
  const canvasRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<"loading" | "error" | "ready">("loading");
  const [loadErr, setLoadErr] = useState("ERR-SYS-001");
  const [attempt, setAttempt] = useState(0);
  const [tree, setTree] = useState<Omit<Tree, "orns" | "hidden" | "lights">>({ roomId: "", me: "", names: new Map() });
  const [orns, setOrns] = useState<Orn[]>([]);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [lights, setLights] = useState(false);
  const [lightsBusy, setLightsBusy] = useState(false);
  const [picked, setPicked] = useState<OrnamentKind>("ball");
  const [draft, setDraft] = useState<{ x: number; y: number } | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  // 메시지 초안. 시트를 닫아도 지우지 않는다(SCR-003 §6 "다시 열 때 유지")
  const [text, setText] = useState("");
  const [msgErr, setMsgErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sheet, setSheet] = useState<SheetKind | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [moving, setMoving] = useState<string | null>(null);
  const [dragPos, setDragPos] = useState<{ id: string; x: number; y: number } | null>(null);
  const drag = useRef<{ id: string; sx: number; sy: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const [token, setToken] = useState<string | null>(null);
  const [confirmRegen, setConfirmRegen] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const [toast, setToast] = useState<{ text: string; error: boolean } | null>(null);
  // 이번 방문에서 이미지 저장·결과물 공유에 성공했는지(설문 BR-017 ②)
  const [resultDone, setResultDone] = useState(false);
  // TreeRoom은 RoomGate가 클라이언트에서 참여 확인 뒤에만 그리므로 렌더 중 localStorage를 읽어도 하이드레이션 불일치가 없다
  const [guideOpen, setGuideOpen] = useState(() => localStorage.getItem(GUIDE_OPEN_KEY) !== "0");
  function toggleGuide() {
    localStorage.setItem(GUIDE_OPEN_KEY, guideOpen ? "0" : "1");
    setGuideOpen(!guideOpen);
  }

  // 서버 상태 전체를 화면에 반영한다. 이미 그린 장식의 key는 유지해(놓기 애니메이션 재생 방지) 아직 응답을 기다리는 임시 마커는 남긴다
  function applyTree(t: Tree) {
    setTree({ roomId: t.roomId, me: t.me, names: t.names });
    setOrns((os) => {
      const keys = new Map(os.map((o) => [o.id, o.key]));
      const rows = t.orns.map((o) => ({ ...o, key: keys.get(o.id) }));
      return [...rows, ...os.filter((o) => o.id.startsWith("tmp-"))];
    });
    setHidden(t.hidden);
    setLights(t.lights);
  }

  useEffect(() => {
    let cancelled = false;
    loadTree(code).then(
      (t) => {
        if (cancelled) return;
        applyTree(t);
        setStatus("ready");
        localStorage.setItem(memberKey(code), "1");
      },
      (e) => {
        if (cancelled) return;
        const c = typeof e === "string" ? e : "ERR-SYS-001";
        if (LEAVE.has(c)) return onLeave(c);
        setLoadErr(c);
        setStatus("error");
      },
    );
    return () => {
      cancelled = true;
    };
  }, [code, attempt, onLeave]);

  // REQ-TREE-001/AC-4: 만들기·참여 직후 첫 진입에만 재입장 링크 패널을 연다. 표시는 입장 화면이 sessionStorage에 남긴다
  useEffect(() => {
    if (status !== "ready") return;
    const k = `tk:first:${code}`;
    if (!sessionStorage.getItem(k)) return;
    sessionStorage.removeItem(k);
    void openReentry();
    // openReentry는 렌더마다 새로 만들어지지만 이 효과는 로드 완료 시 1번만 돌아야 한다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, code]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(t);
  }, [toast]);

  const me = tree.me;
  const participantIds = new Set(tree.names.keys());

  // 서버 행 1개를 반영한다. 내가 놓은 장식은 RPC 응답과 채널 이벤트 중 무엇이 먼저 오든 임시 마커 자리에 1개만 남는다
  function upsertRow(row: Orn) {
    setOrns((os) => {
      const i = os.findIndex((o) => o.id === row.id);
      if (i >= 0) return os.map((o, j) => (j === i ? { ...toOrn(row), key: o.key } : o));
      const t = os.findIndex(
        (o) =>
          o.id.startsWith("tmp-") &&
          o.participant_id === row.participant_id &&
          o.kind === row.kind &&
          Math.abs(o.x - row.x) < SAME_POS &&
          Math.abs(o.y - row.y) < SAME_POS,
      );
      if (t >= 0) return os.map((o, j) => (j === t ? { ...toOrn(row), key: o.key } : o));
      return [...os, toOrn(row)];
    });
  }
  const dropRow = (id: string) => setOrns((os) => os.filter((o) => o.id !== id));

  const { conn, present, cursors, sendCursor } = useRoomChannel(status === "ready" ? tree.roomId : null, me, participantIds, {
    async ornamentChanged(id) {
      const r = await supabase.from("ornaments").select(ORN_COLS).eq("id", id).maybeSingle();
      if (r.data) upsertRow(r.data as Orn);
    },
    async ornamentRemoved(id) {
      const r = await supabase.from("ornaments").select("id").eq("id", id).maybeSingle();
      if (!r.error && !r.data) dropRow(id);
    },
    async lightsChanged() {
      const r = await supabase.from("rooms").select("lights_on").eq("id", tree.roomId).maybeSingle();
      if (r.data) setLights(r.data.lights_on);
    },
    async participantsChanged() {
      const r = await supabase.from("participants").select("id, nickname").eq("room_id", tree.roomId).order("created_at");
      if (r.data) setTree((t) => ({ ...t, names: new Map(r.data.map((p) => [p.id, p.nickname])) }));
    },
    resync(afterLoss) {
      loadTree(code).then(
        (t) => {
          applyTree(t);
          if (afterLoss) setToast({ text: "다시 연결됐어요", error: false });
        },
        (e) => {
          if (typeof e === "string" && LEAVE.has(e)) onLeave(e);
        },
      );
    },
  });
  // 채널이 끊겼으면 쓰기를 막고 요청을 쌓아 두지 않는다(REQ-TREE-002/AC-4, 005/AC-2). 연결 중(진입 직후)에는 막지 않는다
  const ready = status === "ready" && conn !== "lost";
  // 화면의 접속자·커서는 DB 참여자만, 참여 순서대로
  const online = [...tree.names.keys()].filter((id) => present.includes(id));
  const color = (id: string) => FRIEND[[...tree.names.keys()].indexOf(id) % FRIEND.length];

  // REQ-MEAS-001/AC-2: 서로 다른 참여자 2명 이상을 처음 확인하면 1번 기록한다(서버도 최초 1회만 기록)
  const coMarked = useRef(false);
  useEffect(() => {
    if (online.length < 2 || coMarked.current) return;
    coMarked.current = true;
    // PostgREST 빌더는 then을 불러야 요청이 나간다(void만으로는 보내지지 않음, E2E로 확인)
    supabase.rpc("mark_co_presence", { p_code: code }).then(() => {});
  }, [online.length, code]);

  // 커서 흐림 판정용 시계. 커서가 있을 때만 1초마다 돈다
  const [now, setNow] = useState(() => Date.now());
  const hasCursors = Object.keys(cursors).length > 0;
  useEffect(() => {
    if (!hasCursors) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [hasCursors]);
  const visible = orns.filter((o) => !hidden.has(o.id));
  const hiddenOrns = orns.filter((o) => hidden.has(o.id));
  const sel = orns.find((o) => o.id === selected) ?? null;
  const msg = trimText(text);
  const msgLen = graphemeLength(msg);
  const tooLong = msgLen > MSG_MAX;

  function fail(c: string) {
    if (LEAVE.has(c)) return onLeave(c);
    setToast({ text: ERROR_COPY[c] ?? ERROR_COPY["ERR-SYS-001"], error: true });
  }
  // 다른 기기에서 이미 지운 장식이면 화면에서도 뺀다(REQ-TREE-003/AC-5)
  function writeFailed(c: string, id: string) {
    if (c === "ERR-TREE-005") {
      setOrns((os) => os.filter((o) => o.id !== id));
      setSelected(null);
    }
    fail(c);
  }
  const replace = (row: Orn) => setOrns((os) => os.map((o) => (o.id === row.id ? { ...toOrn(row), key: o.key } : o)));

  function posAt(clientX: number, clientY: number) {
    const r = canvasRef.current!.getBoundingClientRect();
    return { x: clamp01((clientX - r.left) / r.width), y: clamp01((clientY - r.top) / r.height) };
  }

  function onCanvasClick(e: React.MouseEvent) {
    if (!ready || busy) return;
    if (selected) return setSelected(null);
    // 키보드로 누르면(detail 0) 좌표가 없어 가운데에 둔다
    const p = e.detail === 0 ? { x: 0.5, y: 0.5 } : posAt(e.clientX, e.clientY);
    if (moving) {
      const id = moving;
      setMoving(null);
      return void moveTo(id, p);
    }
    if (editing) {
      setEditing(null);
      setText("");
    }
    setMsgErr(null);
    setDraft(p);
    setSheet("message");
  }

  async function moveTo(id: string, p: { x: number; y: number }) {
    const prev = orns.find((o) => o.id === id);
    if (!prev) return;
    setOrns((os) => os.map((o) => (o.id === id ? { ...o, ...p } : o)));
    const r = await supabase.rpc("update_ornament", { p_ornament_id: id, p_x: p.x, p_y: p.y, p_message: null });
    if (r.error) {
      setOrns((os) => os.map((o) => (o.id === id ? prev : o)));
      return writeFailed(rpcErrorCode(r.error, r.status), id);
    }
    replace(r.data);
  }

  async function submitMessage(e: React.FormEvent) {
    e.preventDefault();
    if (tooLong || busy) return;
    setBusy(true);
    setMsgErr(null);
    try {
      // REQ-TREE-004/AC-3: 금칙어면 서버를 부르지 않고 시트·입력을 유지한다
      if (msg && (await checkBanned(msg))) return setMsgErr("ERR-TREE-003");
      if (editing) {
        const orig = orns.find((o) => o.id === editing);
        // update_ornament: null은 변경 없음, ''는 메시지 삭제
        const r = await supabase.rpc("update_ornament", {
          p_ornament_id: editing,
          p_x: null,
          p_y: null,
          p_message: msg === (orig?.message ?? "") ? null : msg,
        });
        if (r.error) {
          const c = rpcErrorCode(r.error, r.status);
          if (c === "ERR-TREE-002" || c === "ERR-TREE-003") return setMsgErr(c);
          setSheet(null);
          return writeFailed(c, editing);
        }
        replace(r.data);
        setSheet(null);
        setEditing(null);
        setText("");
        return;
      }
      if (!draft) return;
      const temp: Orn = { id: `tmp-${Date.now()}`, participant_id: me, kind: picked, x: draft.x, y: draft.y, message: msg || null };
      temp.key = temp.id;
      setOrns((os) => [...os, temp]);
      setSheet(null);
      setDraft(null);
      const r = await supabase.rpc("place_ornament", {
        p_code: code,
        p_kind: temp.kind,
        p_x: temp.x,
        p_y: temp.y,
        p_message: temp.message,
      });
      if (r.error) {
        setOrns((os) => os.filter((o) => o.id !== temp.id));
        const c = rpcErrorCode(r.error, r.status);
        // 메시지 문제면 시트와 입력을 되살려 고칠 수 있게 한다(REQ-TREE-004 "실패해도 입력은 유지")
        if (c === "ERR-TREE-002" || c === "ERR-TREE-003") {
          setDraft({ x: temp.x, y: temp.y });
          setMsgErr(c);
          setSheet("message");
          return;
        }
        return fail(c);
      }
      upsertRow(r.data);
      rememberFirstPlaced(code);
      setText("");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    setSheet(null);
    setSelected(null);
    const r = await supabase.rpc("delete_ornament", { p_ornament_id: id });
    if (r.error) return writeFailed(rpcErrorCode(r.error, r.status), id);
    setOrns((os) => os.filter((o) => o.id !== id));
  }

  async function setHide(id: string, h: boolean) {
    const r = await supabase.rpc("set_hidden", { p_ornament_id: id, p_hidden: h });
    if (r.error) return writeFailed(rpcErrorCode(r.error, r.status), id);
    setHidden((s) => {
      const n = new Set(s);
      if (h) n.add(id);
      else n.delete(id);
      return n;
    });
    setSelected(null);
  }

  // BR-008: 1초 안의 연타는 서버가 무시하고 현재 상태를 돌려준다. 화면은 항상 서버 응답을 따른다
  async function toggleLights() {
    setLightsBusy(true);
    const r = await supabase.rpc("toggle_lights", { p_code: code, p_on: !lights });
    setLightsBusy(false);
    if (r.error) return fail(rpcErrorCode(r.error, r.status));
    setLights(r.data.lights_on);
  }

  async function openReentry() {
    setConfirmRegen(false);
    setCopyFailed(false);
    setSheet("reentry");
    if (token) return;
    const r = await supabase.rpc("get_my_reentry_token", { p_code: code });
    if (r.error) return fail(rpcErrorCode(r.error, r.status));
    setToken(r.data.reentry_token);
  }

  const reentryUrl = token ? `${window.location.origin}/t/${code}#k=${token}` : "";

  async function copyReentry() {
    try {
      await navigator.clipboard.writeText(reentryUrl);
      setToast({ text: "링크를 복사했어요", error: false });
    } catch {
      // 클립보드를 못 쓰면 가린 링크를 펼쳐 길게 눌러 복사하게 한다(CPY-SHARE-102)
      setCopyFailed(true);
    }
  }

  async function regenerate() {
    setBusy(true);
    const r = await supabase.rpc("regenerate_reentry_token", { p_code: code });
    setBusy(false);
    setConfirmRegen(false);
    if (r.error) return fail(rpcErrorCode(r.error, r.status));
    setToken(r.data.reentry_token);
    setToast({ text: "새 링크를 만들었어요. 예전 링크는 이제 쓸 수 없어요.", error: false });
  }

  function onMarkerPointerDown(e: React.PointerEvent, o: Orn) {
    suppressClick.current = false;
    if (!ready || o.participant_id !== me || o.id.startsWith("tmp-")) return;
    drag.current = { id: o.id, sx: e.clientX, sy: e.clientY, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function onMarkerPointerMove(e: React.PointerEvent) {
    const d = drag.current;
    if (!d) return;
    if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < DRAG_PX) return;
    d.moved = true;
    setDragPos({ id: d.id, ...posAt(e.clientX, e.clientY) });
  }
  // REQ-TREE-003/AC-1: 끄는 동안은 보내지 않고 손을 뗄 때 1번만 보낸다(§11 #2)
  function onMarkerPointerUp(e: React.PointerEvent) {
    const d = drag.current;
    drag.current = null;
    if (!d?.moved) return;
    suppressClick.current = true;
    setDragPos(null);
    void moveTo(d.id, posAt(e.clientX, e.clientY));
  }

  const header = (
    <SiteHeader>
      <button
        type="button"
        aria-label="메뉴"
        disabled={status !== "ready"}
        onClick={() => setSheet("menu")}
        className="flex size-11 shrink-0 items-center justify-center rounded-lg border-[1.5px] border-ink bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:opacity-45"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden>
          <circle cx="5" cy="12" r="0.6" />
          <circle cx="12" cy="12" r="0.6" />
          <circle cx="19" cy="12" r="0.6" />
        </svg>
      </button>
    </SiteHeader>
  );

  if (status === "error") {
    return (
      <>
        {header}
        <main className="mx-auto flex w-full max-w-[440px] flex-1 flex-col items-center justify-center gap-6 px-6 pb-8 text-center">
          <p role="alert" className="text-[17px] leading-normal">
            {loadErr === "ERR-NET-001" ? ERROR_COPY[loadErr] : "트리 정보를 불러오지 못했어요."}
          </p>
          <button
            type="button"
            onClick={() => {
              setStatus("loading");
              setAttempt((n) => n + 1);
            }}
            className={BTN_SECONDARY}
          >
            다시 시도
          </button>
        </main>
      </>
    );
  }

  const memoAbove = sel ? sel.y > 0.3 : true;
  const mine = orns.filter((o) => o.participant_id === me && o.created_at).map((o) => Date.parse(o.created_at!));
  const myEarliest = mine.length ? Math.min(...mine) : null;

  // REQ-MEAS-003 ③: 닉네임·메시지·재입장 링크가 있는 화면 전체(시트 포함)를 Clarity 녹화에서 가린다. 자식까지 가려진다
  return (
    <div data-clarity-mask="true" className="contents">
      {header}
      <SeasonNoticeBanner />
      {conn === "lost" && (
        <p role="status" className="mx-[clamp(12px,2.4vw,32px)] mb-2 self-start bg-note px-4 py-2.5 text-[15px] leading-normal shadow-note">
          연결이 끊겼어요. 다시 연결하는 중…
        </p>
      )}
      <main
        aria-busy={status !== "ready"}
        className="flex flex-1 flex-wrap-reverse items-stretch gap-x-5 px-[clamp(12px,2.4vw,32px)] pb-[clamp(12px,2.4vw,24px)]"
      >
        <aside
          aria-label="꾸미기 도구"
          className="flex flex-[1_1_200px] flex-col gap-4 self-start rounded-sm bg-surface p-4 shadow-panel"
        >
          <div role="group" aria-label="장식 고르기" className="grid grid-cols-[repeat(auto-fill,minmax(48px,1fr))] gap-1.5">
            {ORNAMENT_KINDS.map((k) => (
              <button
                key={k}
                type="button"
                aria-label={ORNAMENT_LABEL[k]}
                aria-pressed={picked === k}
                disabled={!ready}
                onClick={() => setPicked(k)}
                className={`flex h-[54px] items-center justify-center rounded-full border-2 border-dashed focus-visible:outline-2 focus-visible:outline-ink disabled:opacity-45 ${picked === k ? "border-ink" : "border-transparent"}`}
              >
                <Ornament kind={k} size={32} />
              </button>
            ))}
          </div>
          <div className="flex flex-col gap-1.5 border-t border-dashed border-line pt-2.5">
            <button
              type="button"
              aria-expanded={guideOpen}
              aria-controls="room-guide"
              onClick={toggleGuide}
              className="flex min-h-11 items-center justify-between text-[12px] font-semibold focus-visible:outline-2 focus-visible:outline-ink"
            >
              사용 방법
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
                className={`transition-transform duration-150 ease-out motion-reduce:transition-none ${guideOpen ? "rotate-180" : ""}`}
              >
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>
            {guideOpen && (
              <ol id="room-guide" className="flex flex-col gap-[5px] text-[12px] leading-normal text-ink-soft">
                {GUIDE.map((line, i) => (
                  <li key={line}>
                    <b className="text-ink">{i + 1}</b> {line}
                  </li>
                ))}
                <li className="pt-0.5 text-[11.5px]">장식 1인 20개 · 메시지 100자까지</li>
              </ol>
            )}
            {/* 펼쳐 둔 동안은 1번 안내와 겹치므로 기본 안내를 비운다. 옮기기 안내는 그대로 보인다. 알림 영역은 항상 남겨 둔다 */}
            <p aria-live="polite" className="text-body-sm text-ink-soft">
              {moving ? "옮길 곳을 눌러 주세요." : guideOpen ? "" : "장식을 고르고 트리를 눌러 달아요."}
              {moving && (
                <button type="button" onClick={() => setMoving(null)} className="ml-2 min-h-11 font-semibold text-ink underline">
                  취소
                </button>
              )}
            </p>
          </div>
          {hiddenOrns.length > 0 && (
            <button type="button" onClick={() => setSheet("hidden")} className="min-h-11 text-left text-body-sm font-semibold underline">
              숨긴 장식 {hiddenOrns.length}개 · 다시 보기
            </button>
          )}
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={!ready || lightsBusy}
              onClick={toggleLights}
              className="flex h-[52px] flex-[1_1_140px] items-center justify-center gap-2 rounded-lg border-[1.5px] border-ink bg-surface text-[15px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:opacity-45"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.2h5c0-.9.4-1.7 1.1-2.2A6 6 0 0 0 12 3z" />
              </svg>
              {lights ? "불 끄기" : "불 켜기"}
            </button>
            {/* 저장·공유는 기기 안에서 하므로 연결이 끊겨도 막지 않는다(SCR-004 §4) */}
            <button
              type="button"
              disabled={status !== "ready"}
              onClick={() => setSheet("share")}
              className="flex h-[52px] flex-[1_1_140px] items-center justify-center rounded-xl bg-primary font-hand text-[21px] font-bold text-on-primary shadow-sticker focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink disabled:cursor-not-allowed disabled:opacity-45"
            >
              저장·공유
            </button>
          </div>
        </aside>

        <section aria-label="트리" className="relative flex min-w-0 flex-[999_1_480px] items-center justify-center px-1 pt-1 pb-4">
          {conn === "live" && online.length > 0 && (
            <div
              role="group"
              aria-labelledby="who-title"
              // md 미만은 아바타만 가로로 놓는다. 이름 목록(세로)이면 5명일 때 카드가 트리 오른쪽 위를 덮어
              // 그 자리 장식을 누를 수도, 새로 달 수도 없었다(390px에서 (0.8, 0.4) 확인). 이름은 스크린리더에 남긴다
              className="absolute top-1 right-3 z-20 flex flex-col gap-2 rounded-sm bg-surface px-2.5 py-2 shadow-panel md:px-3.5 md:pt-2.5 md:pb-3"
            >
              <span id="who-title" className="text-caption text-ink-soft max-md:sr-only">
                지금 함께 있는 친구
              </span>
              <ul className="flex flex-row gap-1.5 md:flex-col md:gap-2">
                {online.map((id) => (
                  <li key={id} className="inline-flex items-center gap-1.5 text-[14px] font-medium">
                    <span
                      aria-hidden
                      style={{ background: color(id) }}
                      className="flex size-7 items-center justify-center rounded-full font-hand text-[16px] font-bold shadow-sticker-sm"
                    >
                      {[...(tree.names.get(id) ?? "")][0]}
                    </span>
                    <span className="max-md:sr-only">
                      {tree.names.get(id)}
                      {id === me && " (나)"}
                    </span>
                  </li>
                ))}
              </ul>
              {/* REQ-TREE-006/AC-3: 나만 있으면 초대를 권한다. "친구 초대하기"는 SCR-004를 연다 */}
              {online.length === 1 && (
                <div className="flex max-w-[180px] flex-col gap-2 border-t border-dashed border-line pt-2">
                  <p className="text-body-sm">아직 혼자예요. 친구를 불러 볼까요?</p>
                  <button
                    type="button"
                    onClick={() => setSheet("share")}
                    className="flex h-11 items-center justify-center rounded-lg border-[1.5px] border-ink bg-surface text-[14px] font-semibold focus-visible:outline-2 focus-visible:outline-ink"
                  >
                    친구 초대하기
                  </button>
                </div>
              )}
            </div>
          )}
          {/* Esc로 장식 메모를 닫는다. 포커스는 메모가 아니라 방금 누른 마커에 있으므로 트리 영역에서 받는다 */}
          <div
            ref={canvasRef}
            onKeyDown={(e) => e.key === "Escape" && (setSelected(null), setMoving(null))}
            onPointerMove={(e) => {
              const r = canvasRef.current!.getBoundingClientRect();
              const x = (e.clientX - r.left) / r.width;
              const y = (e.clientY - r.top) / r.height;
              if (x >= 0 && x <= 1 && y >= 0 && y <= 1) sendCursor(x, y);
            }}
            className="relative aspect-[4/5] w-[min(100%,540px)]"
          >
            <TreeArt lit={lights} />
            <button
              type="button"
              aria-label={moving ? "여기로 옮기기" : `트리에 ${ORNAMENT_LABEL[picked]} 달기`}
              disabled={!ready}
              onClick={onCanvasClick}
              className={`absolute inset-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink ${ready ? "cursor-crosshair" : ""}`}
            />
            {visible.map((o) => {
              const p = dragPos?.id === o.id ? dragPos : o;
              const mine = o.participant_id === me;
              return (
                <button
                  key={o.key ?? o.id}
                  type="button"
                  data-ornament={o.id}
                  aria-label={`${ORNAMENT_LABEL[o.kind]}, ${tree.names.get(o.participant_id) ?? ""}${mine ? " (나)" : ""}`}
                  aria-expanded={selected === o.id}
                  onPointerDown={(e) => onMarkerPointerDown(e, o)}
                  onPointerMove={onMarkerPointerMove}
                  onPointerUp={onMarkerPointerUp}
                  onPointerCancel={() => {
                    drag.current = null;
                    setDragPos(null);
                  }}
                  onClick={() => {
                    if (suppressClick.current) return void (suppressClick.current = false);
                    if (status !== "ready" || o.id.startsWith("tmp-")) return;
                    setMoving(null);
                    setSelected(selected === o.id ? null : o.id);
                  }}
                  style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%`, rotate: `${tilt(o.key ?? o.id)}deg` }}
                  className={`ornament-pop absolute flex size-11 -translate-1/2 items-center justify-center focus-visible:outline-2 focus-visible:outline-ink ${mine ? "cursor-grab touch-none" : ""} ${moving === o.id ? "opacity-50" : ""}`}
                >
                  <Ornament kind={o.kind} size={44} />
                </button>
              );
            })}
            {draft && sheet === "message" && (
              <span
                aria-hidden
                style={{ left: `${draft.x * 100}%`, top: `${draft.y * 100}%` }}
                className="pointer-events-none absolute -translate-1/2 opacity-60"
              >
                <Ornament kind={picked} size={44} />
              </span>
            )}
            {sel && (
              <div
                role="group"
                aria-label="장식 메모"
                style={{
                  left: `${Math.min(0.8, Math.max(0.2, sel.x)) * 100}%`,
                  top: `${sel.y * 100}%`,
                  translate: memoAbove ? "-50% calc(-100% - 28px)" : "-50% 28px",
                }}
                className="absolute z-10 flex w-[184px] -rotate-2 flex-col gap-1.5 bg-note px-4 pt-3 pb-2 shadow-note"
              >
                {sel.message && <p className="font-hand text-[22px] leading-[1.15] font-bold text-ink">{sel.message}</p>}
                <p className="text-caption">{tree.names.get(sel.participant_id)}</p>
                <div className="flex flex-wrap gap-x-3 border-t border-dashed border-ink/30 pt-1 text-body-sm font-semibold">
                  {sel.participant_id === me ? (
                    <>
                      <button type="button" disabled={!ready} className="min-h-11 underline disabled:opacity-45" onClick={() => (setMoving(sel.id), setSelected(null))}>
                        옮기기
                      </button>
                      <button
                        type="button"
                        disabled={!ready} className="min-h-11 underline disabled:opacity-45"
                        onClick={() => {
                          setEditing(sel.id);
                          setText(sel.message ?? "");
                          setMsgErr(null);
                          setDraft(null);
                          setSelected(null);
                          setSheet("message");
                        }}
                      >
                        메시지 수정
                      </button>
                      <button type="button" disabled={!ready} className="min-h-11 underline disabled:opacity-45" onClick={() => setSheet("delete")}>
                        지우기
                      </button>
                    </>
                  ) : (
                    <button type="button" disabled={!ready} className="min-h-11 underline disabled:opacity-45" onClick={() => setHide(sel.id, true)}>
                      내 화면에서 숨기기
                    </button>
                  )}
                </div>
              </div>
            )}
            {Object.entries(cursors).map(([id, c]) =>
              conn === "live" && online.includes(id) && id !== me ? (
                <div
                  key={id}
                  data-cursor={id}
                  aria-hidden
                  style={{ left: `${c.x * 100}%`, top: `${c.y * 100}%`, opacity: now - c.at > CURSOR_IDLE_MS ? 0.35 : 1 }}
                  className="remote-cursor pointer-events-none absolute z-10 flex items-start"
                >
                  <svg width="20" height="24" viewBox="0 0 18 22">
                    <path
                      d="M2 1.5 V17 L6.5 12.6 L9.6 19.8 L12.4 18.6 L9.4 11.6 H15.6 Z"
                      fill={color(id)}
                      stroke="#FFFFFF"
                      strokeWidth="1.8"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <span style={{ background: color(id) }} className="mt-4 rounded-xs px-2 py-0.5 text-[12px] font-semibold shadow-[0_0_0_2px_#fff]">
                    {tree.names.get(id)}
                  </span>
                </div>
              ) : null,
            )}
          </div>
        </section>
      </main>

      <Sheet
        open={sheet === "message"} toast={toast}
        title={editing ? "메시지 수정" : `${ORNAMENT_LABEL[picked]} 달기`}
        onClose={() => {
          setSheet(null);
          setDraft(null);
        }}
      >
        <form onSubmit={submitMessage} noValidate className="flex flex-col gap-3">
          <label htmlFor="ornament-message" className="text-label">
            마음을 적어 주세요 (선택, 100자까지)
          </label>
          <textarea
            id="ornament-message"
            rows={3}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setMsgErr(null);
            }}
            aria-invalid={tooLong || !!msgErr}
            aria-describedby="ornament-message-hint"
            className="rounded-md border-[1.5px] border-ink bg-surface px-4 py-3 text-[17px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          />
          <div className="flex justify-between gap-3 text-body-sm text-ink-soft">
            <span id="ornament-message-hint" role="alert" className="text-ink">
              {tooLong ? ERROR_COPY["ERR-TREE-002"] : msgErr ? ERROR_COPY[msgErr] : ""}
            </span>
            <span aria-hidden>
              {msgLen}/{MSG_MAX}
            </span>
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="추천 메시지">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  setText(s);
                  setMsgErr(null);
                }}
                className="min-h-11 rounded-md border-[1.5px] border-line bg-surface px-3 text-body-sm font-medium focus-visible:outline-2 focus-visible:outline-ink"
              >
                {s}
              </button>
            ))}
          </div>
          <button type="submit" disabled={tooLong || busy || !ready} className={BTN_PRIMARY}>
            {editing ? "저장" : "달기"}
          </button>
        </form>
      </Sheet>

      <Sheet open={sheet === "delete"} toast={toast} title="이 장식을 지울까요?" onClose={() => setSheet(null)}>
        <button type="button" className={BTN_PRIMARY} onClick={() => sel && remove(sel.id)}>
          지우기
        </button>
        <button type="button" className={BTN_SECONDARY} onClick={() => setSheet(null)}>
          취소
        </button>
      </Sheet>

      <Sheet open={sheet === "menu"} toast={toast} title="메뉴" onClose={() => setSheet(null)}>
        <button type="button" className={BTN_SECONDARY} onClick={openReentry}>
          내 재입장 링크
        </button>
      </Sheet>

      <Sheet open={sheet === "reentry"} toast={toast} title="내 재입장 링크" onClose={() => setSheet(null)}>
        <p className="text-body-md">이 링크는 나만 쓰는 링크예요. 다른 기기에서 나로 들어올 때 쓰고, 단톡방에는 올리지 마세요.</p>
        {confirmRegen ? (
          <>
            <p role="alert" className="bg-note px-4 py-3 text-body-md shadow-note">
              새 링크를 만들면 예전 링크는 더 이상 쓸 수 없고, 이 기기를 뺀 다른 기기는 다시 들어와야 해요.
            </p>
            <button type="button" disabled={busy || !ready} className={BTN_PRIMARY} onClick={regenerate}>
              새 링크 만들기
            </button>
            <button type="button" className={BTN_SECONDARY} onClick={() => setConfirmRegen(false)}>
              취소
            </button>
          </>
        ) : (
          <>
            {/* REQ-TREE-009/AC-1·REQ-MEAS-003: 링크는 <a href>로 두지 않고 가린 글자로만 보인다 */}
            <p data-testid="reentry-link" className="rounded-md bg-surface-sunken px-3 py-3 text-body-sm break-all select-all">
              {token ? (copyFailed ? reentryUrl : `${window.location.origin}/t/${code}#k=${token.slice(0, 4)}••••••••`) : "…"}
            </p>
            {copyFailed && <p role="alert" className="text-body-sm">복사가 안 됐어요. 아래 링크를 길게 눌러 복사해 주세요.</p>}
            <button type="button" disabled={!token} className={BTN_PRIMARY} onClick={copyReentry}>
              내 재입장 링크 복사
            </button>
            <button type="button" disabled={!token} className={BTN_SECONDARY} onClick={() => setConfirmRegen(true)}>
              새 링크 만들기
            </button>
          </>
        )}
      </Sheet>

      {/* SCR-004는 열 때 마운트한다(열 때마다 이미지를 새로 만들고 상태를 처음부터 시작) */}
      {sheet === "share" && (
        <ShareSheet
          onClose={() => setSheet(null)}
          code={code}
          canvasRef={canvasRef}
          ornaments={visible
            .filter((o) => !o.id.startsWith("tmp-"))
            .map((o) => ({ id: o.id, x: o.x, y: o.y, tilt: tilt(o.key ?? o.id) }))}
          lights={lights}
          hiddenCount={hiddenOrns.length}
          notify={(text, error = false) => setToast({ text, error })}
          onResult={() => setResultDone(true)}
          toast={toast}
        />
      )}

      {status === "ready" && (
        <SurveyCard
          code={code}
          myEarliest={myEarliest}
          resultDone={resultDone}
        />
      )}

      <Sheet open={sheet === "hidden"} toast={toast} title={`숨긴 장식 ${hiddenOrns.length}개`} onClose={() => setSheet(null)}>
        <ul className="flex flex-col gap-2">
          {hiddenOrns.map((o) => (
            <li key={o.id} className="flex items-center gap-3">
              <Ornament kind={o.kind} size={32} />
              <span className="flex-1 text-body-md">{tree.names.get(o.participant_id)}</span>
              <button type="button" className="min-h-11 text-body-sm font-semibold underline" onClick={() => setHide(o.id, false)}>
                다시 보기
              </button>
            </li>
          ))}
        </ul>
      </Sheet>

      {/* 시트가 열려 있으면 토스트는 시트 안에서 보인다(Sheet toast) */}
      <Toast toast={sheet ? null : toast} />
    </div>
  );
}
