import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";
const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const supabaseWs = supabase.replace(/^http/, "ws");

// PRD 16 보안 헤더. 스크립트는 nonce 없이 'unsafe-inline'을 허용한다(사용자 결정 2026-12-17):
// Next가 넣는 인라인 스크립트를 nonce로 받으려면 모든 페이지를 요청마다 렌더링해야 해 Workers CPU 한도(OQ-019)에 부담이고,
// 직접 넣는 GA·Clarity 스크립트에도 nonce를 넘겨야 한다. 출력은 React가 이스케이프하고 dangerouslySetInnerHTML은 쓰지 않는다.
// 외부 출처는 공식 CSP 안내를 따른다 — GA(분석 전용, developers.google.com/tag-platform/security/guides/csp),
// Clarity(learn.microsoft.com/clarity/setup-and-installation/clarity-csp), Turnstile(developers.cloudflare.com/turnstile/reference/content-security-policy)
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} https://www.googletagmanager.com https://*.clarity.ms https://challenges.cloudflare.com`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://www.googletagmanager.com https://*.google-analytics.com https://*.clarity.ms https://c.bing.com",
  `connect-src 'self' ${supabase} ${supabaseWs} https://www.googletagmanager.com https://*.google-analytics.com https://*.google.com https://*.clarity.ms https://c.bing.com${isDev ? " ws:" : ""}`,
  "frame-src https://challenges.cloudflare.com",
  // 운영 빌드(Vite)는 작은 글꼴 파일(woff·woff2)을 data: URL로 CSS에 넣는다. 개발 서버는 파일로 줘서 개발에서는 드러나지 않았다
  "font-src 'self' data:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
          // 방 주소(/t/방코드)가 다른 사이트나 분석 도구의 이전 페이지 주소로 실리지 않게 출처만 보낸다(PRD 16, REQ-MEAS-003)
          { key: "Referrer-Policy", value: "strict-origin" },
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
    ];
  },
};

export default nextConfig;
