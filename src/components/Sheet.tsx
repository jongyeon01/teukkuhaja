"use client";

import { useEffect, useRef } from "react";

// BottomSheet(PRD 14, DESIGN.md): 모바일은 화면 아래 붙은 시트, md 이상은 가운데 대화상자.
// 네이티브 <dialog>의 showModal()이 Esc 닫기·포커스 가두기·배경 막을 처리한다.
// open 속성이 아니라 showModal()로 열어야 모달이 된다. Esc는 React 밖에서 닫으므로 close 이벤트로 상태를 맞춘다.
export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={onClose}
      // 배경 막(::backdrop)을 누르면 닫는다. 시트 안을 누른 경우 target은 안쪽 요소다
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="m-0 mt-auto w-full max-w-none rounded-t-sheet bg-surface p-0 text-ink backdrop:bg-ink/45 md:m-auto md:max-w-[440px] md:rounded-sheet"
    >
      <div className="flex flex-col gap-4 px-6 pt-3 pb-6 md:pt-6">
        <span aria-hidden className="mx-auto h-1 w-10 rounded-full bg-line md:hidden" />
        <h2 className="font-hand text-title">{title}</h2>
        {children}
      </div>
    </dialog>
  );
}

// 시트 안 버튼 모양(DESIGN.md Button): 주요 = 빨간 스티커, 보조 = 흰 바탕 + Ink 테두리
export const BTN_PRIMARY =
  "flex h-14 w-full items-center justify-center rounded-xl bg-primary font-hand text-button text-on-primary shadow-sticker focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink disabled:cursor-not-allowed disabled:opacity-45";
export const BTN_SECONDARY =
  "flex h-[52px] w-full items-center justify-center rounded-lg border-[1.5px] border-ink bg-surface text-[15px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:opacity-45";
