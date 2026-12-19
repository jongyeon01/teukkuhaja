import type { Metadata } from "next";
// 글꼴은 직접 호스팅한다. vinext의 next/font/google은 실행 중 Google CDN에서 불러와
// 동의 전에도 방문자 IP가 Google로 가고, PRD 16의 CSP·국외 이전 목록에 없는 출처가 생긴다.
import "@fontsource/gaegu/700.css";
import "@fontsource/ibm-plex-sans-kr/400.css";
import "@fontsource/ibm-plex-sans-kr/500.css";
import "@fontsource/ibm-plex-sans-kr/600.css";
import "./globals.css";
import { Consent } from "@/components/Consent";
import { TRANSFERS } from "@/lib/privacy";

export const metadata: Metadata = {
  title: "트꾸하자",
  description: "친구들과 함께 트리를 꾸며요. 링크 하나로 최대 5명, 가입 없이 바로",
  metadataBase: new URL("https://teukkuhaja.somaindev.workers.dev"),
  // 링크 미리보기(REQ-OG-001). 루트 layout에 두어 /와 /t/[code]가 같은 고정 값을 쓴다. 방 내용은 넣지 않는다(BR-003)
  openGraph: {
    title: "트꾸하자 — 같이 트리 꾸미자 🎄",
    description: "링크 하나로 친구들과 같은 크리스마스 트리를 함께 꾸며요",
    // 이미지는 파일 규칙 app/opengraph-image.png로 둔다. public/ 정적 자산은 Content-Length 없이 청크로 나가고
    // Range를 받지 않는데, 그때 카톡 말풍선이 이미지 일부만 확대해 보여줬다. 파일 규칙은 워커가 길이와 내용 해시 주소를 붙여 준다
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        {children}
        {/* 국외 이전 표는 서버에서 처리방침 원본을 파싱해 필요한 칸만 넘긴다(초안 원문은 클라이언트에 보내지 않는다) */}
        <Consent transfers={TRANSFERS} />
      </body>
    </html>
  );
}
