import type { Metadata } from "next";
// 글꼴은 직접 호스팅한다. vinext의 next/font/google은 실행 중 Google CDN에서 불러와
// 동의 전에도 방문자 IP가 Google로 가고, PRD 16의 CSP·국외 이전 목록에 없는 출처가 생긴다.
import "@fontsource/gaegu/700.css";
import "@fontsource/ibm-plex-sans-kr/400.css";
import "@fontsource/ibm-plex-sans-kr/500.css";
import "@fontsource/ibm-plex-sans-kr/600.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "트꾸하자",
  description: "친구들과 함께 트리를 꾸며요. 링크 하나로 최대 5명, 가입 없이 바로",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
