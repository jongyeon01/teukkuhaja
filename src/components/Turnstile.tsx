"use client";

import { useEffect, useRef } from "react";

// Cloudflare Turnstile 명시적 렌더링(developers.cloudflare.com/turnstile/get-started/client-side-rendering/).
// 토큰은 1회용·5분 유효다. 위젯 자체 실패는 Turnstile이 스스로 재시도하고(기본 retry), 서버에 닿아
// 쓰인 토큰이 거부되면 부모가 key를 바꿔 위젯을 새로 그린다. 여기서 다시 그리지 않는 이유: 스크립트가
// 막혀 있거나(광고 차단·오프라인) 실패 키면 다시 그려도 실패해 끝없이 반복한다.
type TurnstileApi = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  remove: (id: string) => void;
};
declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let scriptLoading: Promise<TurnstileApi> | null = null;

function loadTurnstile(): Promise<TurnstileApi> {
  scriptLoading ??= new Promise<TurnstileApi>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SRC;
    s.async = true;
    s.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("turnstile missing")));
    s.onerror = () => {
      scriptLoading = null;
      reject(new Error("turnstile script failed"));
    };
    document.head.appendChild(s);
  });
  return scriptLoading;
}

type Props = { onToken: (token: string | null) => void; onError: () => void };

export function Turnstile({ onToken, onError }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const cb = useRef(onToken);
  const err = useRef(onError);
  useEffect(() => {
    cb.current = onToken;
    err.current = onError;
  });

  useEffect(() => {
    let id: string | undefined;
    let api: TurnstileApi | undefined;
    let cancelled = false;
    loadTurnstile()
      .then((t) => {
        if (cancelled || !box.current) return;
        api = t;
        id = t.render(box.current, {
          sitekey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
          language: "ko",
          size: "flexible",
          callback: (token: string) => cb.current(token),
          "error-callback": () => {
            cb.current(null);
            err.current();
          },
          "expired-callback": () => cb.current(null),
        });
      })
      .catch(() => {
        if (cancelled) return;
        cb.current(null);
        err.current();
      });
    return () => {
      cancelled = true;
      if (api && id) api.remove(id);
    };
  }, []);

  return <div ref={box} className="min-h-[65px]" />;
}
