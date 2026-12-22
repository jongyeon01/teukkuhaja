import { TreeArt } from "@/components/TreeArt";

// 최소 지원 너비는 Tailwind md(768px)다(사용자 결정 2026-12-22, PRD 24). 휴대폰은 proxy가 기기로 판별해 /pc를 보여 주고,
// PC·태블릿은 너비를 브라우저만 알기 때문에 CSS로 덮는다. 창을 넓히면 새로고침 없이 사라져 방 접속도 유지된다.
// /pc 화면도 768px 미만이라 루트 layout에 두지 않고 막을 화면에만 넣는다.
// TreeArt의 SVG 필터 id가 페이지 안에서 겹치므로 화면 맨 끝에 둬서 본문 트리의 정의가 먼저 오게 한다.
export function NarrowScreenNotice() {
  return (
    <div className="fixed inset-0 z-[60] hidden flex-col items-center justify-center gap-6 paper-grid px-6 text-center max-md:flex">
      <div className="w-[120px] rotate-3">
        <TreeArt />
      </div>
      <div className="flex max-w-[440px] flex-col gap-2.5">
        <h1 className="font-hand text-headline">창을 조금 더 넓혀 주세요</h1>
        <p className="text-body-md text-ink-soft">
          트꾸하자는 가로 768px 이상 화면에 맞춰져 있어요.
          <br />
          브라우저 창을 넓히거나, 태블릿은 가로로 돌려 주세요.
        </p>
      </div>
    </div>
  );
}
