// 정적 OG(app/opengraph-image.tsx) 카드. scored 프로젝트의 og-card와 같은 방식이다(사용자 결정 2026-12-19)
// Workers에는 node_modules 파일이 없어 readFile이 실패하고(top-level이라 워커 전체가 안 뜬다) 글꼴은 빌드 때 번들에 넣는다.
// ?inline은 base64 data URL 문자열이 된다
import gaegu114 from "@fontsource/gaegu/files/gaegu-114-700-normal.woff?inline";
import gaegu115 from "@fontsource/gaegu/files/gaegu-115-700-normal.woff?inline";
import gaegu116 from "@fontsource/gaegu/files/gaegu-116-700-normal.woff?inline";
import gaegu117 from "@fontsource/gaegu/files/gaegu-117-700-normal.woff?inline";
import gaegu118 from "@fontsource/gaegu/files/gaegu-118-700-normal.woff?inline";
import gaegu119 from "@fontsource/gaegu/files/gaegu-119-700-normal.woff?inline";
import plex115 from "@fontsource/ibm-plex-sans-kr/files/ibm-plex-sans-kr-115-600-normal.woff?inline";
import plex117 from "@fontsource/ibm-plex-sans-kr/files/ibm-plex-sans-kr-117-600-normal.woff?inline";
import plex118 from "@fontsource/ibm-plex-sans-kr/files/ibm-plex-sans-kr-118-600-normal.woff?inline";
import plex119 from "@fontsource/ibm-plex-sans-kr/files/ibm-plex-sans-kr-119-600-normal.woff?inline";
import plexLatin from "@fontsource/ibm-plex-sans-kr/files/ibm-plex-sans-kr-latin-600-normal.woff?inline";
import iconSvg from "@/app/icon.svg?raw";

// DESIGN.md 색. satori는 CSS 변수를 못 읽어 값을 직접 쓴다
export const BG = "#FBFCF8"; // paper
export const FG = "#1F2A44"; // ink
export const MUTED = "#556177"; // ink-soft
export const OG_SIZE = { width: 1200, height: 630 };

export const HEADLINE = ["친구들과 함께", "트리를 꾸며요"]; // 랜딩 h1과 같은 문구
export const BRAND = "트꾸하자";
export const SUB = "링크 하나로 최대 5명 · 가입 없이 바로";

// @fontsource는 글꼴을 unicode-range 조각으로 나눠 둔다. satori는 woff2를 못 읽고 한 파일짜리 글꼴도 없어서,
// 카드 글자를 덮는 woff 조각만 넘긴다. 같은 이름으로 넘기면 satori가 한 조각만 남겨(로컬 렌더 확인) 조각마다 이름을 달리하고
// fontFamily에 목록으로 준다.
// 문구를 바꾸면 필요한 조각이 달라진다. og-card.test.ts가 위 문구로 다시 계산해 이 목록과 비교한다
export const OG_FONT_FILES = {
  gaegu: [gaegu114, gaegu115, gaegu116, gaegu117, gaegu118, gaegu119],
  plex: [plex115, plex117, plex118, plex119, plexLatin],
};

const bytes = (dataUrl: string) => Uint8Array.from(atob(dataUrl.slice(dataUrl.indexOf(",") + 1)), (c) => c.charCodeAt(0)).buffer;

const pieces = (family: string, files: string[], weight: 600 | 700) =>
  files.map((d, i) => ({ name: `${family}-${i}`, data: bytes(d), weight, style: "normal" as const }));
const gaeguFonts = pieces("Gaegu", OG_FONT_FILES.gaegu, 700);
const plexFonts = pieces("IBMPlexSansKR", OG_FONT_FILES.plex, 600);
const GAEGU = gaeguFonts.map((f) => f.name).join(", ");
const PLEX = plexFonts.map((f) => f.name).join(", ");

export const ogFonts = [...gaeguFonts, ...plexFonts];

// 로고는 파비콘과 같은 트리 아이콘 + 워드마크. 텍스트만 두면 아이콘이 빠진다
const iconSrc = `data:image/svg+xml;base64,${btoa(iconSvg)}`;

// 크기와 여백은 scored 기준(2026-12-13 실측)을 따른다: 카카오톡 말풍선은 1200px을 약 250pt로 줄여 보여줘 글자는 최소 56px,
// 카카오 2:1 스마트 크롭과 Threads 가장자리 크롭을 피하는 안전영역(x120–1080, y63–567)
export function DefaultOg() {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        background: BG,
        color: FG,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "72px 120px",
      }}
    >
      <div style={{ display: "flex", alignItems: "center" }}>
        {/* next/image는 satori가 렌더하지 못해 <img>를 쓴다(Next opengraph-image 문서 예시와 같음) */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={iconSrc} width={96} height={96} alt="" />
        <div style={{ marginLeft: 16, fontFamily: GAEGU, fontSize: 88, color: "#1E7A4C" }}>{BRAND}</div>
      </div>
      {/* satori는 \n을 접는다. 줄은 요소로 나눈다 */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          marginTop: 24,
          fontFamily: GAEGU,
          fontSize: 108,
          lineHeight: 1.15,
        }}
      >
        {HEADLINE.map((line) => (
          <div key={line}>{line}</div>
        ))}
      </div>
      <div style={{ display: "flex", marginTop: 28, fontFamily: PLEX, fontSize: 56, letterSpacing: -1.5, color: MUTED }}>
        {SUB}
      </div>
    </div>
  );
}
