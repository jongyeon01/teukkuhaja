import Link from "next/link";
import { NarrowScreenNotice } from "@/components/NarrowScreenNotice";
import { Ornament, type OrnamentKind } from "@/components/Ornament";
import { SiteHeader } from "@/components/SiteHeader";
import { TreeArt } from "@/components/TreeArt";
import { Faq } from "./_landing/Faq";
import { SeasonNoticeBanner, StartOrEnded } from "./_landing/SeasonAware";

// 시안 Main.dc.html의 장식 위치(트리 영역 비율)·크기·기울기
const SAMPLE_ORNAMENTS: { kind: OrnamentKind; left: string; top: string; rotate: number; size: number }[] = [
  { kind: "ball", left: "39%", top: "36%", rotate: -8, size: 44 },
  { kind: "bell", left: "62%", top: "47%", rotate: 10, size: 42 },
  { kind: "cane", left: "33%", top: "62%", rotate: -14, size: 44 },
  { kind: "gift", left: "67%", top: "68%", rotate: 6, size: 46 },
  { kind: "sock", left: "50%", top: "76%", rotate: -4, size: 46 },
];

export default function LandingPage() {
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <SeasonNoticeBanner />
      <main className="flex flex-1 items-center justify-center px-6 pt-2 pb-6">
        <div className="flex w-full max-w-[1040px] flex-wrap items-center justify-center gap-x-16 gap-y-8">
          <div className="flex flex-[1_1_300px] justify-center">
            <div className="relative w-full max-w-[480px] -rotate-2">
              <TreeArt />
              {SAMPLE_ORNAMENTS.map((o) => (
                <div
                  key={o.kind}
                  className="absolute"
                  style={{ left: o.left, top: o.top, transform: `translate(-50%, -50%) rotate(${o.rotate}deg)` }}
                >
                  <Ornament kind={o.kind} size={o.size} />
                </div>
              ))}
            </div>
          </div>
          <div className="flex max-w-[460px] flex-[1_1_300px] flex-col items-start gap-7">
            <div className="flex flex-col gap-3">
              <h1 className="font-hand text-display">
                친구들과 함께
                <br />
                트리를 꾸며요
              </h1>
              <p className="text-[clamp(16px,1.5vw,18px)] leading-[1.6] text-ink-soft">링크 하나로 최대 5명, 가입 없이 바로</p>
            </div>
            <StartOrEnded />
          </div>
        </div>
      </main>
      <Faq />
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
      <NarrowScreenNotice />
    </div>
  );
}
