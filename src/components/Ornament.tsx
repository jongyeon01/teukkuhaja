// 원본: docs/design/canvas/Ornament.dc.html. 키 목록은 서버 place_ornament 검증 목록과 같아야 한다.
export const ORNAMENT_KINDS = [
  "ball", "star", "bell", "cane", "gift", "sock",
  "snowman", "cookie", "hat", "holly", "mitten", "snowflake",
] as const;
export type OrnamentKind = (typeof ORNAMENT_KINDS)[number];

const RED = "#E5482F";
const GOLD = "#F2B826";
const BLUE = "#6FB7E8";
const PINK = "#F29BB8";
const PURPLE = "#C9A7F0";
const GREEN = "#8FD19E";
const LEAF = "#1E7A4C";
const BROWN = "#B8763E";
// 흰 몸통 장식은 흰 칼선과 섞이므로 연회색 바탕 + Line 테두리로 윤곽을 남긴다
const SNOW = "#F3F6F9";
const SNOW_EDGE = "#C5D0DC";
const INK = "#1F2A44";

export const ORNAMENT_LABEL: Record<OrnamentKind, string> = {
  ball: "방울", star: "별", bell: "종", cane: "사탕 지팡이", gift: "선물 상자", sock: "양말",
  snowman: "눈사람", cookie: "진저브레드", hat: "산타 모자", holly: "호랑가시나무", mitten: "벙어리장갑", snowflake: "눈꽃",
};

function Shape({ kind }: { kind: OrnamentKind }) {
  switch (kind) {
    case "ball":
      return (
        <>
          <rect x="16.5" y="5" width="7" height="6" rx="1.5" fill="#C9A94F" />
          <circle cx="20" cy="23" r="13" fill={RED} />
          <circle cx="15" cy="18" r="3.2" fill="#FFFFFF" fillOpacity="0.55" />
        </>
      );
    case "star":
      return (
        <polygon
          points="20,3 24.9,14.2 37,15.3 27.9,23.4 30.6,35.3 20,29 9.4,35.3 12.1,23.4 3,15.3 15.1,14.2"
          fill={GOLD} stroke="#FFF3C4" strokeWidth="1.2" strokeLinejoin="round"
        />
      );
    case "bell":
      return (
        <>
          <path d="M20 5 C12.5 5 10.5 13 10.5 21 L7 29 H33 L29.5 21 C29.5 13 27.5 5 20 5 Z" fill={GOLD} />
          <circle cx="20" cy="32.5" r="3.5" fill="#A87716" />
          <path d="M14 13 Q15 9 18 8" stroke="#FFFFFF" strokeOpacity="0.6" strokeWidth="2" fill="none" strokeLinecap="round" />
        </>
      );
    case "cane":
      return (
        <>
          <path d="M25 36 V14 a6.5 6.5 0 0 0 -13 0" stroke="#FFFFFF" strokeWidth="6" fill="none" strokeLinecap="round" />
          <path d="M25 36 V14 a6.5 6.5 0 0 0 -13 0" stroke={RED} strokeWidth="6" fill="none" strokeDasharray="4 4" />
        </>
      );
    case "gift":
      return (
        <>
          <rect x="8" y="16" width="24" height="19" rx="2" fill={BLUE} />
          <rect x="6" y="11" width="28" height="7" rx="2" fill={BLUE} />
          <rect x="18" y="11" width="4" height="24" fill={GOLD} />
          <path d="M20 11 C15 4 10 8 14 11 Z M20 11 C25 4 30 8 26 11 Z" fill={GOLD} />
        </>
      );
    case "sock":
      return (
        <>
          <path d="M14 9 H26 V23 L31 27 Q35 34 28 35.5 H18 Q11.5 35.5 11.5 29 V23 L14 21 Z" fill={PINK} />
          <rect x="12.5" y="4.5" width="15" height="7" rx="2" fill="#FFFFFF" />
        </>
      );
    case "snowman":
      return (
        <>
          <circle cx="20" cy="27" r="10" fill={SNOW} stroke={SNOW_EDGE} strokeWidth="1.2" />
          <circle cx="20" cy="13.5" r="7" fill={SNOW} stroke={SNOW_EDGE} strokeWidth="1.2" />
          <path d="M12.5 19 Q20 22.5 27.5 19 L28 22 Q20 25.5 12 22 Z" fill={RED} />
          <path d="M24.5 21 L27 28 L23.5 27.5 Z" fill={RED} />
          <circle cx="17.6" cy="12.3" r="1.1" fill={INK} />
          <circle cx="22.4" cy="12.3" r="1.1" fill={INK} />
          <path d="M20 14.3 L24 15.4 L20 16.2 Z" fill="#FF7B5C" />
          <circle cx="20" cy="27" r="1.1" fill={INK} />
          <circle cx="20" cy="31" r="1.1" fill={INK} />
        </>
      );
    case "cookie":
      return (
        <>
          <path
            d="M20 4.5 a5.5 5.5 0 0 1 4.6 8.5 H31 a3 3 0 0 1 0 6 H25.5 L29 32.5 a3 3 0 0 1 -5.6 2 L20 27 L16.6 34.5 a3 3 0 0 1 -5.6 -2 L14.5 19 H9 a3 3 0 0 1 0 -6 H15.4 A5.5 5.5 0 0 1 20 4.5 Z"
            fill={BROWN}
          />
          <circle cx="18" cy="9.6" r="0.9" fill={INK} />
          <circle cx="22" cy="9.6" r="0.9" fill={INK} />
          <path d="M18 11.8 Q20 13.2 22 11.8" stroke={INK} strokeWidth="0.9" fill="none" strokeLinecap="round" />
          <path d="M10 16 h3 M27 16 h3 M14.5 30.5 l1.5 -2.5 M25.5 30.5 l-1.5 -2.5" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="20" cy="18" r="1.4" fill={RED} />
          <circle cx="20" cy="22.5" r="1.4" fill={GREEN} />
        </>
      );
    case "hat":
      return (
        <>
          <path d="M8 28 C10 16 16 7.5 24 6.5 C29 6 32.5 9.5 33 14 C30.5 12 27.5 12.5 26.5 16 L30 28 Z" fill={RED} />
          <path d="M14 13 Q17 9.5 21 8.5" stroke="#FFFFFF" strokeOpacity="0.5" strokeWidth="2" fill="none" strokeLinecap="round" />
          <rect x="5.5" y="26.5" width="27" height="8" rx="4" fill="#FFFFFF" stroke={SNOW_EDGE} strokeWidth="1" />
          <circle cx="32.5" cy="15.5" r="4.2" fill="#FFFFFF" stroke={SNOW_EDGE} strokeWidth="1" />
        </>
      );
    case "holly":
      return (
        <>
          <path d="M20 21 C16 15 10 17 7 12 C8 16 5.5 17.5 4 20 C7 19.5 8 22 6.5 25 C11 22.5 15 26 20 21 Z" fill={LEAF} />
          <path d="M20 21 C24 15 30 17 33 12 C32 16 34.5 17.5 36 20 C33 19.5 32 22 33.5 25 C29 22.5 25 26 20 21 Z" fill="#23885A" />
          <path d="M20 21 L9 18.5 M20 21 L31 18.5" stroke={GREEN} strokeWidth="1" strokeLinecap="round" />
          <circle cx="16.5" cy="25.5" r="4.2" fill={RED} />
          <circle cx="23.5" cy="25.5" r="4.2" fill={RED} />
          <circle cx="20" cy="31" r="4.2" fill={RED} />
          <circle cx="15.2" cy="24.2" r="1.2" fill="#FFFFFF" fillOpacity="0.6" />
          <circle cx="22.2" cy="24.2" r="1.2" fill="#FFFFFF" fillOpacity="0.6" />
          <circle cx="18.7" cy="29.7" r="1.2" fill="#FFFFFF" fillOpacity="0.6" />
        </>
      );
    case "mitten":
      return (
        <>
          <path d="M13 26 V14.5 C13 8.5 17 5.5 21.5 5.5 C26.5 5.5 29 9 29 14 V26 Z" fill={PURPLE} />
          <path d="M13 18.5 C9.5 17 6 18.5 6.5 22 C7 25 10.5 26.5 13 25 Z" fill={PURPLE} />
          <path d="M16 11 Q18 8 21 7.6" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="2" fill="none" strokeLinecap="round" />
          <path d="M17 16 l2 2 l2 -2 l2 2 l2 -2" stroke="#FFFFFF" strokeWidth="1.4" fill="none" strokeLinejoin="round" />
          <rect x="11.5" y="25" width="19" height="9.5" rx="2.5" fill="#FFFFFF" stroke={SNOW_EDGE} strokeWidth="1" />
        </>
      );
    case "snowflake":
      return (
        <>
          <g stroke={BLUE} strokeWidth="3.2" strokeLinecap="round" fill="none">
            <path d="M20 4 V36 M6.1 12 L33.9 28 M6.1 28 L33.9 12" />
            <path d="M15.5 7.5 L20 11.5 L24.5 7.5 M15.5 32.5 L20 28.5 L24.5 32.5" />
            <path d="M7.3 18 L13.1 16.3 L11.6 10.6 M28.4 29.4 L26.9 23.7 L32.7 22" />
            <path d="M11.6 29.4 L13.1 23.7 L7.3 22 M32.7 18 L26.9 16.3 L28.4 10.6" />
          </g>
          <circle cx="20" cy="20" r="3" fill="#FFFFFF" stroke={BLUE} strokeWidth="2" />
        </>
      );
  }
}

export function Ornament({ kind, size = 40 }: { kind: OrnamentKind; size?: number }) {
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} role="img" aria-label={ORNAMENT_LABEL[kind]} className="block sticker-cut-2">
      <Shape kind={kind} />
    </svg>
  );
}
