// 원본: docs/design/canvas/Ornament.dc.html. 키 목록은 서버 place_ornament 검증 목록과 같아야 한다.
export const ORNAMENT_KINDS = ["ball", "star", "bell", "cane", "gift", "sock"] as const;
export type OrnamentKind = (typeof ORNAMENT_KINDS)[number];

const RED = "#E5482F";
const GOLD = "#F2B826";
const BLUE = "#6FB7E8";
const PINK = "#F29BB8";

export const ORNAMENT_LABEL: Record<OrnamentKind, string> = {
  ball: "방울", star: "별", bell: "종", cane: "사탕 지팡이", gift: "선물 상자", sock: "양말",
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
  }
}

export function Ornament({ kind, size = 40 }: { kind: OrnamentKind; size?: number }) {
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} role="img" aria-label={ORNAMENT_LABEL[kind]} className="block sticker-cut-2">
      <Shape kind={kind} />
    </svg>
  );
}
