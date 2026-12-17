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
  // 방 주소(/t/방코드)가 다른 사이트나 분석 도구의 이전 페이지 주소로 실리지 않게 출처만 보낸다(PRD 16 Referrer-Policy, REQ-MEAS-003)
  referrer: "strict-origin",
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
