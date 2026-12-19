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
    // 카카오톡은 이미지를 주소 기준으로 캐시해서 같은 이름으로 바꾸면 예전 이미지가 계속 나온다. 이미지를 바꿀 때는 파일 이름도 바꾼다.
    // 카톡 말풍선은 여백이 많은 이미지에서 문구 부분만 크게 확대해 보여줬다(2026-12-19 실기기). 그래서 문구가 가로 전체를 채우는 구도로 둔다
    images: [{ url: "/og-v4.jpg", width: 1200, height: 600 }],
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
