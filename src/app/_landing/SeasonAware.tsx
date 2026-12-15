"use client";

import { PrimaryLink } from "@/components/PrimaryLink";
import { useSeasonPhase } from "@/lib/season";

export function SeasonNoticeBanner() {
  if (useSeasonPhase() !== "notice") return null;
  return (
    <div role="status" className="mx-[clamp(20px,4vw,48px)] mb-2 self-start bg-note px-4 py-2.5 text-[15px] leading-normal shadow-note">
      1월 31일이 지나면 트리가 사라져요. 이미지로 저장해 두세요.
    </div>
  );
}

export function StartOrEnded() {
  if (useSeasonPhase() === "ended") {
    return <p className="font-hand text-title">올해 트리 시즌이 끝났어요. 함께해 줘서 고마워요!</p>;
  }
  return (
    <PrimaryLink href="/new" className="max-w-[340px]">
      우리 트리 만들기
    </PrimaryLink>
  );
}
