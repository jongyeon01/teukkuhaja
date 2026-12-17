"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { RichInline } from "@/components/Rich";
import { loadTools, pageChanged, readConsent, setConsent, subscribeConsent, type Consent } from "@/lib/analytics";
import type { TransferRow } from "@/lib/privacy";

// 동의 상태(이 브라우저 localStorage). 서버 렌더링·하이드레이션 전에는 저장소를 모르므로 "unknown"이다.
// 이때 배너·설정 버튼을 그리거나 켜면 하이드레이션 전 클릭이 사라진다(2-3 입력 손실과 같은 종류)
export type ConsentView = Consent | "unknown";
export function useConsent(): ConsentView {
  return useSyncExternalStore<ConsentView>(subscribeConsent, readConsent, () => "unknown");
}

// 모든 화면 아래의 분석 동의 배너(REQ-MEAS-002)와 도구 로드·화면 전환 page_view(REQ-MEAS-003)
export function Consent({ transfers }: { transfers: TransferRow[] }) {
  const consent = useConsent();
  const pathname = usePathname();
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    if (consent === "granted") loadTools();
  }, [consent]);

  useEffect(() => {
    pageChanged(pathname);
  }, [pathname]);

  // 배너 높이만큼 화면 아래를 비워 입장 제출 버튼·트리 도구 막대를 가리지 않는다(AC-1 "조작이 막히지 않는다").
  // "자세히 보기"를 펼친 높이(최대 70vh)까지 비우면 입장 화면의 고정 제출 영역이 그만큼 올라가 제목·입력칸을 덮는다(2-7 캡처).
  // 펼친 동안은 배너가 페이지 위에 겹치게 두고, 접힌 높이만 반영한다
  useEffect(() => {
    const el = ref.current;
    const root = document.documentElement;
    if (!el) {
      root.style.setProperty("--consent-h", "0px");
      return;
    }
    const ro = new ResizeObserver(() => {
      if (!el.querySelector("details")?.open) root.style.setProperty("--consent-h", `${el.offsetHeight}px`);
    });
    ro.observe(el);
    return () => {
      ro.disconnect();
      root.style.setProperty("--consent-h", "0px");
    };
  }, [consent]);

  if (consent !== null) return null;
  return (
    <aside
      ref={ref}
      aria-label="분석 동의"
      className="fixed inset-x-0 bottom-0 z-40 max-h-[70vh] overflow-y-auto border-t-[1.5px] border-line bg-surface px-[clamp(16px,4vw,48px)] py-3 shadow-panel"
    >
      <div className="mx-auto flex max-w-[960px] flex-col gap-2.5">
        <p className="text-body-md">
          서비스를 더 좋게 만들려고 방문 기록(Google Analytics, Microsoft Clarity)을 모아도 될까요? 닉네임과 메시지는 보내지 않아요.
        </p>
        <details className="text-body-sm">
          <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold">자세히 보기</summary>
          <div className="flex flex-col gap-2 pb-2">
            <p>
              좋아요를 누르면 아래 정보가 해외 회사로 보내져요. 괜찮아요를 눌러도 서비스는 똑같이 쓸 수 있고, 나중에 개인정보 처리방침에서 언제든 바꿀 수
              있어요.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-caption font-normal">
                <thead>
                  <tr>
                    <th scope="col" className="border border-line bg-surface-sunken px-2 py-1.5 text-left" />
                    <th scope="col" className="border border-line bg-surface-sunken px-2 py-1.5 text-left">
                      Google Analytics
                    </th>
                    <th scope="col" className="border border-line bg-surface-sunken px-2 py-1.5 text-left">
                      Microsoft Clarity
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {transfers.map((r) => (
                    <tr key={r.label}>
                      <th scope="row" className="border border-line px-2 py-1.5 text-left align-top font-semibold">
                        {r.label}
                      </th>
                      <td className="border border-line px-2 py-1.5 align-top">
                        <RichInline x={r.ga} />
                      </td>
                      <td className="border border-line px-2 py-1.5 align-top">
                        <RichInline x={r.clarity} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </details>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setConsent("granted")}
            className="flex h-11 flex-[1_1_120px] items-center justify-center rounded-lg border-[1.5px] border-ink bg-ink text-[15px] font-semibold text-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            좋아요
          </button>
          <button
            type="button"
            onClick={() => setConsent("denied")}
            className="flex h-11 flex-[1_1_120px] items-center justify-center rounded-lg border-[1.5px] border-ink bg-surface text-[15px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            괜찮아요
          </button>
          <Link href="/privacy" className="inline-flex min-h-11 items-center px-1 text-body-sm text-ink-soft underline">
            개인정보 처리방침
          </Link>
        </div>
      </div>
    </aside>
  );
}

// /privacy의 분석 설정(REQ-MEAS-002/AC-3)
export function ConsentSettings() {
  const consent = useConsent();
  return (
    <section aria-labelledby="consent-settings" className="flex flex-col gap-3 rounded-sm bg-surface p-4 shadow-panel">
      <h2 id="consent-settings" className="text-[19px] font-semibold">
        분석 설정
      </h2>
      <p role="status" className="text-body-md">
        {consent === "unknown"
          ? "…"
          : consent === "granted"
          ? "지금은 방문 기록 분석(Google Analytics, Microsoft Clarity)이 켜져 있어요."
          : consent === "denied"
            ? "지금은 방문 기록 분석이 꺼져 있어요."
            : "아직 방문 기록 분석을 고르지 않았어요. 고르기 전에는 꺼져 있어요."}
      </p>
      <div className="flex flex-wrap gap-2.5">
        <button
          type="button"
          disabled={consent === "granted" || consent === "unknown"}
          onClick={() => setConsent("granted")}
          className="flex h-11 flex-[1_1_140px] items-center justify-center rounded-lg border-[1.5px] border-ink bg-surface text-[15px] font-semibold disabled:opacity-45"
        >
          분석 켜기
        </button>
        <button
          type="button"
          disabled={consent === "denied" || consent === "unknown"}
          onClick={() => setConsent("denied")}
          className="flex h-11 flex-[1_1_140px] items-center justify-center rounded-lg border-[1.5px] border-ink bg-surface text-[15px] font-semibold disabled:opacity-45"
        >
          분석 끄기
        </button>
      </div>
    </section>
  );
}
