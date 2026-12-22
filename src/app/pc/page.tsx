import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { TreeArt } from "@/components/TreeArt";
import { PcAddress } from "./PcAddress";

export const metadata: Metadata = { title: "트꾸하자", robots: { index: false } };

// 휴대폰 안내(src/proxy.ts가 rewrite). 사용자 결정(2026-12-22): 트리 꾸미기는 PC에서 가장 잘 즐길 수 있어 휴대폰은 완전히 막는다.
export default function PcOnlyPage() {
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-[440px] flex-1 flex-col items-center justify-center gap-6 px-6 pb-8 text-center">
        <div className="w-[120px] rotate-3">
          <TreeArt />
        </div>
        <div className="flex flex-col gap-2.5">
          <h1 className="font-hand text-headline">PC에서 만나요</h1>
          <p className="text-body-md text-ink-soft">
            더 나은 사용 경험을 위해 PC 환경에 최적화된 서비스입니다.
            <br />
            PC 혹은 태블릿 PC에서 접속해 주세요.
          </p>
        </div>
        <PcAddress />
      </main>
      <footer className="px-6 pb-4 text-center text-body-sm">
        <Link href="/privacy" className="inline-flex min-h-11 items-center px-2 text-ink-soft underline">
          개인정보 처리방침
        </Link>
        <a
          href="https://www.jongyeon.dev"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center px-2 text-ink-soft underline"
        >
          by BANKAN
        </a>
      </footer>
    </div>
  );
}
