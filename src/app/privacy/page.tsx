import type { Metadata } from "next";
import { ConsentSettings } from "@/components/Consent";
import { RichBlocks } from "@/components/Rich";
import { SiteHeader } from "@/components/SiteHeader";
import { POLICY } from "@/lib/privacy";

export const metadata: Metadata = { title: "개인정보 처리방침 — 트꾸하자" };

// REQ-PRIV-001: 원본은 docs/research/개인정보처리방침/초안.md(src/lib/privacy.ts가 게시 범위만 잘라 파싱)
export default function PrivacyPage() {
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-[760px] flex-col gap-3 px-[clamp(20px,4vw,48px)] pb-12 text-body-md leading-relaxed">
        <div className="flex flex-col gap-3 rounded-sm bg-surface p-[clamp(16px,3vw,32px)] shadow-panel">
          <RichBlocks blocks={POLICY} />
        </div>
        <ConsentSettings />
      </main>
    </div>
  );
}
