"use client";

import { useEffect, useRef, useState } from "react";
import { BTN_PRIMARY, BTN_SECONDARY, Sheet } from "@/components/Sheet";
import { supabase } from "@/lib/supabase";
import { buildTreeSvg, isInApp, svgToPng, type ImageOrnament } from "./treeImage";

const FILE_NAME = "teukkuhaja-tree.png";
const INVITE_TEXT = "같이 트리 꾸미자! 링크로 바로 들어와 🎄";
const RESULT_TEXT = "우리가 함께 꾸민 트리예요 🎄";
// 실시간 변경이 잇따를 때 이미지를 매번 다시 만들지 않는다
const REBUILD_MS = 300;

// 열 때 마운트하고 닫으면 언마운트한다(TreeRoom). 그래서 열 때마다 상태가 처음부터 시작한다
type Props = {
  onClose: () => void;
  code: string;
  canvasRef: React.RefObject<HTMLDivElement | null>;
  // 지금 화면에 보이는 장식(숨김 제외). 이 값이 바뀌면 이미지를 다시 만든다
  ornaments: ImageOrnament[];
  lights: boolean;
  hiddenCount: number;
  notify: (text: string, error?: boolean) => void;
  // 저장·공유 성공(설문 BR-017 ②)
  onResult: () => void;
  toast: { text: string; error: boolean } | null;
};

// 판정 기록(H-03). 실패해도 저장·공유는 이미 기기에서 끝났으므로 성공으로 보이고 다시 보내지 않는다(SCR-004 §9.4, §11 #2).
// PostgREST 빌더는 then을 불러야 요청이 나간다(2-5에서 확인)
function record(code: string, kind: "image_saved" | "result_shared") {
  supabase.rpc("record_result_action", { p_code: code, p_kind: kind }).then(() => {});
}

// SCR-004 저장·공유(SCR-003 위 바텀시트). 원본 시안 docs/design/canvas/Share.dc.html
export function ShareSheet({ onClose, code, canvasRef, ornaments, lights, hiddenCount, notify, onResult, toast }: Props) {
  const linkRef = useRef<HTMLParagraphElement>(null);
  const [png, setPng] = useState<{ blob: Blob; url: string } | null>(null);
  // 마지막으로 만든(또는 실패한) 화면 상태. 지금 상태와 다르면 만드는 중이다
  const [builtFor, setBuiltFor] = useState<string | null>(null);
  const [buildFailed, setBuildFailed] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const [inAppImage, setInAppImage] = useState(false);
  const sharing = useRef(false);
  // 트리 화면은 하이드레이션 뒤에만 그려지므로(RoomGate가 게이트 조회 후 마운트) 렌더 중에 브라우저 값을 읽어도 된다
  const inviteUrl = `${window.location.origin}/t/${code}`;
  const canShare = typeof navigator.share === "function";
  const inApp = isInApp(navigator.userAgent);
  // 장식·조명이 바뀌었는지 비교할 값(배열 자체는 렌더마다 새로 만들어진다)
  const shape = JSON.stringify([ornaments, lights]);
  const building = builtFor !== shape;

  // 결정 2: navigator.share는 누른 직후에만 열리므로 이미지를 시트를 열 때 미리 만든다
  useEffect(() => {
    let cancelled = false;
    const [orns] = JSON.parse(shape) as [ImageOrnament[]];
    const t = setTimeout(async () => {
      try {
        const el = canvasRef.current;
        if (!el) throw new Error("no canvas");
        const blob = await svgToPng(buildTreeSvg(el, orns));
        if (cancelled) return;
        // 다시 만드는 동안에도 이전 이미지로 버튼을 쓸 수 있다. 이전 주소는 아래 효과가 풀어 준다
        setPng({ blob, url: URL.createObjectURL(blob) });
        setBuildFailed(false);
      } catch {
        if (!cancelled) setBuildFailed(true);
      } finally {
        if (!cancelled) setBuiltFor(shape);
      }
    }, REBUILD_MS);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [shape, canvasRef]);

  // 이미지가 바뀌거나 시트가 닫히면(언마운트) 이전 blob 주소를 푼다
  useEffect(() => {
    if (!png) return;
    return () => URL.revokeObjectURL(png.url);
  }, [png]);

  async function copyInvite() {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopyFailed(false);
      notify("링크를 복사했어요");
    } catch {
      // REQ-SHARE-001/AC-2: 링크를 직접 길게 눌러 복사할 수 있게 선택해 둔다
      setCopyFailed(true);
      const el = linkRef.current;
      if (el) {
        const range = document.createRange();
        range.selectNodeContents(el);
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(range);
      }
    }
  }

  // 공유 시트 결과: 완료면 true, 사용자 취소면 false. 그 밖의 실패는 안내만 하고 기록하지 않는다
  async function share(data: ShareData): Promise<boolean> {
    if (sharing.current) return false;
    sharing.current = true;
    try {
      await navigator.share(data);
      return true;
    } catch (e) {
      if ((e as Error)?.name !== "AbortError") notify("잠시 문제가 생겼어요. 다시 시도해 주세요.", true);
      return false;
    } finally {
      sharing.current = false;
    }
  }

  function saveImage() {
    if (!png) return notify("이미지를 만들지 못했어요. 다시 시도해 주세요.", true);
    if (inApp) {
      // REQ-SHARE-003/AC-4: 다운로드 대신 이미지를 띄우고 길게 눌러 저장하게 한다. 띄운 시점을 저장으로 기록한다
      setInAppImage(true);
      record(code, "image_saved");
      onResult();
      return;
    }
    const a = document.createElement("a");
    a.href = png.url;
    a.download = FILE_NAME;
    a.click();
    notify("이미지를 저장했어요");
    record(code, "image_saved");
    onResult();
  }

  async function shareResult() {
    if (!png) return notify("이미지를 만들지 못했어요. 다시 시도해 주세요.", true);
    const file = new File([png.blob], FILE_NAME, { type: "image/png" });
    const withFile = typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });
    // REQ-SHARE-004: 파일 공유가 안 되면 결과 문구와 방 링크를 보낸다. 완료됐을 때만 기록한다
    const done = await share(withFile ? { files: [file], text: RESULT_TEXT } : { text: RESULT_TEXT, url: inviteUrl });
    if (!done) return;
    record(code, "result_shared");
    onResult();
  }

  const imageReady = !!png && !buildFailed;

  return (
    <Sheet open title="저장·공유" onClose={onClose} toast={toast}>
      <div className="flex flex-col gap-2.5">
        <p
          ref={linkRef}
          data-testid="invite-link"
          className={`rounded-md border-[1.5px] border-dashed bg-surface-sunken px-4 py-3.5 text-[14px] break-all select-all ${copyFailed ? "border-ink" : "border-line-strong"}`}
        >
          {inviteUrl}
        </p>
        {copyFailed && (
          <p role="alert" className="text-body-sm">
            복사가 안 됐어요. 아래 링크를 길게 눌러 복사해 주세요.
          </p>
        )}
        <div className="flex flex-wrap gap-2.5">
          <button type="button" onClick={copyInvite} className={`${BTN_SECONDARY} flex-[1_1_150px]`}>
            초대 링크 복사
          </button>
          {canShare && (
            <button
              type="button"
              onClick={() => share({ text: INVITE_TEXT, url: inviteUrl })}
              className={`${BTN_SECONDARY} flex-[1_1_150px]`}
            >
              초대 링크 보내기
            </button>
          )}
        </div>
      </div>

      <div className="border-t-[1.5px] border-dashed border-line" />

      <div className="flex items-center gap-4">
        <div className="flex h-[90px] w-[72px] shrink-0 items-center justify-center overflow-hidden rounded-xs bg-paper shadow-panel">
          {png ? (
            // 생성한 이미지 미리보기(blob 주소라 next/image 최적화 대상이 아니다)
            // eslint-disable-next-line @next/next/no-img-element
            <img src={png.url} alt="" className="size-full object-cover" />
          ) : (
            <span className="text-caption text-ink-soft">{buildFailed ? "!" : "…"}</span>
          )}
        </div>
        <p role="note" className="text-[14px] leading-relaxed text-ink-soft">
          {hiddenCount > 0 ? `숨긴 장식 ${hiddenCount}개는 이미지에 포함되지 않아요.` : "지금 내 화면의 트리를 이미지로 남겨요."}
        </p>
      </div>
      {buildFailed && (
        <p role="alert" className="text-body-sm">
          이미지를 만들지 못했어요. 다시 시도해 주세요.
        </p>
      )}

      {inAppImage && png && (
        <div className="flex flex-col gap-2">
          <p role="status" className="bg-note px-4 py-3 text-body-md shadow-note">
            이 앱 안에서는 바로 저장이 안 될 수 있어요. 이미지를 길게 눌러 저장하거나, 링크를 복사해 다른 브라우저로 열어 주세요.
          </p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={png.url} alt="우리가 함께 꾸민 트리 이미지" className="w-full rounded-sm shadow-panel" />
        </div>
      )}

      <div className="flex flex-col gap-3" aria-busy={building}>
        <button type="button" disabled={!imageReady} onClick={saveImage} className={BTN_PRIMARY}>
          {building && !png ? "이미지 만드는 중…" : "트리 이미지 저장"}
        </button>
        {canShare && (
          <button type="button" disabled={!imageReady} onClick={shareResult} className={BTN_SECONDARY}>
            트리 자랑하기
          </button>
        )}
      </div>
    </Sheet>
  );
}
