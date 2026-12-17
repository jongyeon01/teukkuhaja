"use client";

import { useEffect, useId, useState } from "react";
import { ERROR_COPY, rpcErrorCode } from "@/lib/errors";
import { supabase } from "@/lib/supabase";

// 사용 후 설문(REQ-TREE-010, BR-013·017). 카드만 보이고 진행은 막지 않는다
const QUESTIONS = [
  "같이 있는 느낌이 들었나요?",
  "친구들의 커서가 도움이 됐나요?",
  "트꾸하자가 마음에 들었나요?",
  "친구들과 함께 꾸미는 게 즐거웠나요?",
];
const SCALE = ["전혀 아니다", "아니다", "보통", "그렇다", "매우 그렇다"];
// 설문 종료 시각 = 판정 기준 시각(PRD 10 시각 상수). 표시는 기기 시계, 접수는 서버가 판정한다(SCR-003 §11 #5)
export const SURVEY_END_AT = new Date("2027-01-01T00:00:00+09:00");
// BR-017 ①: 내가 처음 장식을 놓은 지 3분
export const SURVEY_DELAY_MS = 3 * 60_000;

const key = {
  answered: (c: string) => `tk:survey:answered:${c}`,
  dismissed: (c: string) => `tk:survey:dismissed:${c}`,
  firstPlaced: (c: string) => `tk:survey:first:${c}`,
};

// 이 브라우저·이 방에서 처음 놓은 시각(최초 1번만 기록). 서버 first_ornament_at은 클라이언트가 읽을 수 없다(PRD 09)
export function rememberFirstPlaced(code: string, at = Date.now()) {
  if (!localStorage.getItem(key.firstPlaced(code))) localStorage.setItem(key.firstPlaced(code), String(at));
}

type Props = {
  code: string;
  // 지금 남아 있는 내 장식 중 가장 이른 created_at(ms). 없으면 null
  myEarliest: number | null;
  // BR-017 ②: 이미지 저장·결과물 공유 성공
  resultDone: boolean;
};

export function SurveyCard({ code, myEarliest, resultDone }: Props) {
  const ids = useId();
  // 출시 시각 ≤ 기기 시각 < 설문 종료 시각(BR-013). 출시 시각을 받은 시점에 판정한다
  const [inPeriod, setInPeriod] = useState(false);
  const [due, setDue] = useState(false);
  // 이번 방문에서 닫았거나 다 보낸 뒤에는 다시 띄우지 않는다
  const [closed, setClosed] = useState(false);
  const [answers, setAnswers] = useState<(number | null)[]>([null, null, null, null]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  // 마운트할 때(= 이번 방문) 저장소를 한 번 읽는다. 렌더 중 localStorage 접근은 하이드레이션 뒤라 안전하다(트리는 클라이언트에서만 그림)
  const [blocked] = useState(
    () => !!localStorage.getItem(key.answered(code)) || Number(localStorage.getItem(key.dismissed(code)) ?? 0) >= 2,
  );

  useEffect(() => {
    if (blocked) return;
    let cancelled = false;
    supabase
      .from("app_settings")
      .select("launched_at")
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled || !data?.launched_at) return;
        const now = Date.now();
        setInPeriod(Date.parse(data.launched_at) <= now && now < SURVEY_END_AT.getTime());
      });
    return () => {
      cancelled = true;
    };
  }, [blocked]);

  // BR-017 ①: 남은 시간만큼 기다렸다가 띄운다(트리 화면에 머무는 동안 3분이 지나도 뜨게)
  useEffect(() => {
    const stored = Number(localStorage.getItem(key.firstPlaced(code))) || null;
    const first = [stored, myEarliest].filter((v): v is number => v !== null).sort((a, b) => a - b)[0];
    if (first === undefined) return;
    const t = setTimeout(() => setDue(true), Math.max(0, first + SURVEY_DELAY_MS - Date.now()));
    return () => clearTimeout(t);
  }, [code, myEarliest]);

  // 카드가 닫힌 뒤의 안내("고마워요!" 등)는 잠시 보이고 사라진다
  useEffect(() => {
    if (!closed || !msg) return;
    const t = setTimeout(() => setMsg(null), 3000);
    return () => clearTimeout(t);
  }, [closed, msg]);

  const show = !blocked && !closed && inPeriod && (due || resultDone);
  if (!show && !msg) return null;

  function later() {
    localStorage.setItem(key.dismissed(code), String(Number(localStorage.getItem(key.dismissed(code)) ?? 0) + 1));
    setClosed(true);
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (answers.some((a) => a === null) || busy) return;
    setBusy(true);
    const [q1, q2, q3, q4] = answers as number[];
    const r = await supabase.rpc("submit_survey", { p_code: code, p_q1: q1, p_q2: q2, p_q3: q3, p_q4: q4 });
    setBusy(false);
    if (r.error) {
      const c = rpcErrorCode(r.error, r.status);
      // 기간이 끝났거나 이미 응답했으면 이 방에서는 다시 띄우지 않는다
      if (c === "ERR-SURVEY-001" || c === "ERR-SURVEY-002") {
        localStorage.setItem(key.answered(code), "1");
        setClosed(true);
        setMsg(ERROR_COPY[c]);
      } else setMsg(ERROR_COPY[c] ?? ERROR_COPY["ERR-SYS-001"]);
      return;
    }
    localStorage.setItem(key.answered(code), "1");
    setClosed(true);
    setMsg("고마워요!");
  }

  if (!show) {
    return (
      <p role="status" className="fixed right-4 bottom-[calc(var(--consent-h,0px)+16px)] z-30 rounded-lg bg-surface px-4 py-3 text-body-md shadow-panel">
        {msg}
      </p>
    );
  }

  return (
    <form
      onSubmit={send}
      aria-labelledby={`${ids}-title`}
      className="fixed inset-x-3 bottom-[calc(var(--consent-h,0px)+12px)] z-30 mx-auto flex max-h-[70vh] max-w-[420px] flex-col gap-3 overflow-y-auto rounded-sm bg-surface p-4 shadow-panel md:right-6 md:left-auto"
    >
      <h2 id={`${ids}-title`} className="font-hand text-[26px] font-bold">
        잠깐! 오늘 어땠나요?
      </h2>
      {QUESTIONS.map((q, i) => (
        <fieldset key={q} className="flex flex-col gap-1.5">
          <legend className="mb-1 text-label">{q}</legend>
          <div className="grid grid-cols-5 gap-1">
            {SCALE.map((label, v) => (
              <label
                key={label}
                className="flex min-h-11 cursor-pointer flex-col items-center justify-center rounded-md border-[1.5px] border-line px-0.5 py-1 text-center text-[11px] leading-tight has-[:checked]:border-ink has-[:checked]:bg-surface-sunken has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ink"
              >
                <input
                  type="radio"
                  name={`${ids}-q${i}`}
                  value={v + 1}
                  checked={answers[i] === v + 1}
                  onChange={() => setAnswers((a) => a.map((x, j) => (j === i ? v + 1 : x)))}
                  className="sr-only"
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      {msg && (
        <p role="alert" className="text-body-sm">
          {msg}
        </p>
      )}
      <div className="flex gap-2.5">
        <button
          type="submit"
          disabled={answers.some((a) => a === null) || busy}
          className="flex h-11 flex-1 items-center justify-center rounded-lg border-[1.5px] border-ink bg-ink text-[15px] font-semibold text-surface disabled:opacity-45"
        >
          보내기
        </button>
        <button type="button" onClick={later} className="flex h-11 flex-1 items-center justify-center rounded-lg border-[1.5px] border-ink bg-surface text-[15px] font-semibold">
          나중에
        </button>
      </div>
    </form>
  );
}
