"use client";

import { useEffect, useRef } from "react";

// 뒤로가기(하드웨어 백 포함)로 열린 시트를 닫는다(SCR-003·SCR-004 "뒤로가기/하드웨어 백").
// 열린 시트가 하나라도 있으면 같은 주소의 기록을 하나만 쌓아 두고, 뒤로가기(popstate)가 오면 열린 시트를 모두 닫는다.
// 시트를 바꾸는 경우(메뉴 → 재입장 링크)는 한 렌더에서 닫힘과 열림이 함께 일어난다. 그래서 기록 되돌리기는 마이크로태스크로
// 미뤄 그때도 열린 시트가 없을 때만 한다. 같은 주소로 돌아가는 popstate는 vinext가 다시 불러오지 않는다(isSameAppRouteTarget)
const openSheets = new Set<() => void>();
let entryPushed = false;
let pushedHref = "";
if (typeof window !== "undefined") {
  window.addEventListener("popstate", () => {
    if (!entryPushed || !openSheets.size) return;
    entryPushed = false;
    for (const close of [...openSheets]) close();
  });
}
function holdHistory(close: () => void) {
  openSheets.add(close);
  if (!entryPushed) {
    entryPushed = true;
    // 앱 라우터의 history.state를 그대로 넘기면 vinext가 내부 이동 기록으로 처리한다. 새 외부 기록으로 쌓는다
    history.pushState(null, "");
    pushedHref = location.href;
  }
  return () => {
    openSheets.delete(close);
    queueMicrotask(() => {
      if (openSheets.size || !entryPushed) return;
      entryPushed = false;
      // 시트가 열린 채 다른 화면으로 옮겨 가며 닫힌 경우(해제 → 참여 화면 등)는 되돌리면 이전 화면으로 끌려간다
      if (location.href === pushedHref) history.back();
    });
  };
}

// BottomSheet(PRD 14, DESIGN.md): 모바일은 화면 아래 붙은 시트, md 이상은 가운데 대화상자.
// 네이티브 <dialog>의 showModal()이 Esc 닫기·포커스 가두기·배경 막을 처리한다.
// open 속성이 아니라 showModal()로 열어야 모달이 된다. Esc는 React 밖에서 닫으므로 close 이벤트로 상태를 맞춘다.
export function Sheet({
  open,
  onClose,
  title,
  children,
  toast,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  // 시트가 열린 동안의 안내 토스트. showModal()로 연 대화상자는 최상위 층(top layer)이라 페이지의 토스트는
  // z-index와 관계없이 그 아래에 깔리고(390px에서 elementFromPoint로 확인) 바깥 영역은 inert가 된다. 그래서 대화상자 안에 그린다
  toast?: { text: string; error: boolean } | null;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  // close 이벤트는 비동기로 온다. 코드가 닫은 경우(다른 시트로 바뀜)까지 onClose를 부르면 새로 연 시트를 닫아 버린다(E2E로 재현)
  const closingByCode = useRef(false);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) {
      closingByCode.current = true;
      d.close();
    }
  }, [open]);

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });
  useEffect(() => {
    if (open) return holdHistory(() => onCloseRef.current());
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={() => {
        if (closingByCode.current) closingByCode.current = false;
        else onClose();
      }}
      // 배경 막(::backdrop)을 누르면 닫는다. 시트 안을 누른 경우 target은 안쪽 요소다
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="m-0 mt-auto w-full max-w-none rounded-t-sheet bg-surface p-0 text-ink backdrop:bg-ink/45 md:m-auto md:max-w-[440px] md:rounded-sheet"
    >
      <div className="flex flex-col gap-4 px-6 pt-3 pb-6 md:pt-6">
        <span aria-hidden className="mx-auto h-1 w-10 rounded-full bg-line md:hidden" />
        <div className="flex items-start justify-between gap-3">
          <h2 className="font-hand text-title">{title}</h2>
          <button
            type="button"
            aria-label="닫기"
            onClick={onClose}
            className="flex size-11 shrink-0 items-center justify-center rounded-lg focus-visible:outline-2 focus-visible:outline-ink"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        {children}
      </div>
      {/* 시트 안에서는 화면 위쪽에 띄운다. 아래에 두면 하단 시트의 주요 버튼을 가린다(390px 캡처로 확인) */}
      <Toast toast={open ? toast : null} top />
    </dialog>
  );
}

// 시트 안 버튼 모양(DESIGN.md Button): 주요 = 빨간 스티커, 보조 = 흰 바탕 + Ink 테두리
export const BTN_PRIMARY =
  "flex h-14 w-full items-center justify-center rounded-xl bg-primary font-hand text-button text-on-primary shadow-sticker focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink disabled:cursor-not-allowed disabled:opacity-45";
export const BTN_SECONDARY =
  "flex h-[52px] w-full items-center justify-center rounded-lg border-[1.5px] border-ink bg-surface text-[15px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:opacity-45";

// 화면 아래 토스트(DESIGN.md: 오류는 Ink 바탕 + 흰 글자). 내용이 바뀔 때 읽히도록 비어 있어도 항상 렌더링한다
export function Toast({ toast, top = false }: { toast?: { text: string; error: boolean } | null; top?: boolean }) {
  return (
    <p
      role="status"
      className={`pointer-events-none fixed inset-x-0 z-50 ${top ? "top-6" : "bottom-6"} mx-auto w-fit max-w-[90vw] rounded-lg px-4 py-3 text-body-md shadow-panel transition-opacity ${toast ? "opacity-100" : "opacity-0"} ${toast?.error ? "bg-ink text-surface" : "bg-surface text-ink"}`}
    >
      {toast?.text ?? ""}
    </p>
  );
}
