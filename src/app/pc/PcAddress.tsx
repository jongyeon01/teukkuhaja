"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { BTN_SECONDARY } from "@/components/Sheet";

const noop = () => () => {};

// proxy가 rewrite로 보여 주므로 주소창에는 원래 주소(방 링크 등)가 남아 있다. 그 주소를 PC에서 그대로 치도록 보여 준다.
// 서버 렌더에는 주소를 알 수 없어(rewrite 뒤 경로는 /pc) 하이드레이션 뒤에 채운다.
function readAddress() {
  const path = location.pathname === "/" || location.pathname === "/pc" ? "" : location.pathname;
  return location.host + path;
}

export function PcAddress() {
  const address = useSyncExternalStore(noop, readAddress, () => null);
  const ref = useRef<HTMLParagraphElement>(null);
  const [copied, setCopied] = useState<boolean | null>(null);

  async function copy() {
    if (!address) return;
    try {
      await navigator.clipboard.writeText(`https://${address}`);
      setCopied(true);
    } catch {
      // 카카오톡 인앱 등 클립보드가 막힌 곳: 주소를 선택해 두어 길게 눌러 복사하게 한다(ShareSheet와 같은 방식)
      setCopied(false);
      const el = ref.current;
      if (el) {
        const range = document.createRange();
        range.selectNodeContents(el);
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(range);
      }
    }
  }

  return (
    <div className="flex w-full flex-col gap-3 bg-note px-5 py-4 text-left shadow-note">
      <p className="text-caption">PC 주소창에 입력하세요</p>
      <p ref={ref} className="min-h-[1.6em] break-all text-body-lg font-semibold select-all">
        {address}
      </p>
      <button type="button" onClick={copy} disabled={!address} className={BTN_SECONDARY}>
        주소 복사
      </button>
      <p role="status" className="text-body-sm empty:hidden">
        {copied === true ? "주소를 복사했어요" : copied === false ? "주소를 길게 눌러 복사해 주세요" : ""}
      </p>
    </div>
  );
}
