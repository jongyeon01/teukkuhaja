// 원본: docs/design/canvas/TreeArt.dc.html (DESIGN.md "트리" 확정 시안 A)
const OFF = "#B7C0CC";
const BULBS: [number, number, "a" | "b" | "c"][] = [
  [128, 137, "a"], [160, 146, "b"], [192, 137, "c"],
  [102, 240, "b"], [136, 252, "c"], [184, 252, "a"], [218, 240, "b"],
  [76, 302, "a"], [244, 302, "c"],
];
const LIT = { a: "#FFD84D", b: "#FF7B5C", c: "#7CC8FF" };

export function TreeArt({ lit = true, className = "" }: { lit?: boolean; className?: string }) {
  return (
    <svg
      viewBox="0 0 320 400"
      role="img"
      aria-label={lit ? "조명이 켜진 크리스마스 트리" : "조명이 꺼진 크리스마스 트리"}
      className={`block w-full overflow-visible sticker-cut-5 ${className}`}
    >
      <defs>
        <filter id="tree-glow" x="-80%" y="-80%" width="260%" height="260%">
          <feGaussianBlur stdDeviation="3.5" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <rect x="141" y="316" width="38" height="50" rx="5" fill="#8A5A36" />
      <path
        d="M160 34 C151 52 130 90 106 120 C118 117 128 118 135 121 C114 158 90 190 63 221 C82 217 98 218 109 223 C86 260 60 290 35 318 C92 331 228 331 285 318 C260 290 234 260 211 223 C222 218 238 217 257 221 C230 190 206 158 185 121 C192 118 202 117 214 120 C190 90 169 52 160 34 Z"
        fill="#1E7A4C"
      />
      <path
        d="M160 34 C151 52 130 90 106 120 C118 117 128 118 135 121 C114 158 90 190 63 221 C82 217 98 218 109 223 C86 260 60 290 35 318 C70 326 112 330 160 330 C150 300 146 230 160 34 Z"
        fill="#23885A"
      />
      <path
        d="M120 128 Q160 150 200 128 M94 230 Q160 262 226 230"
        stroke="#F2B826"
        strokeWidth="2.4"
        strokeDasharray="1 7"
        strokeLinecap="round"
        fill="none"
      />
      <g className="tree-bulbs" filter={lit ? "url(#tree-glow)" : undefined}>
        {BULBS.map(([cx, cy, c]) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="5.5" fill={lit ? LIT[c] : OFF} />
        ))}
        <path
          d="M160 6 L168.5 25 L189 27 L173.5 40.5 L178 61 L160 50.5 L142 61 L146.5 40.5 L131 27 L151.5 25 Z"
          fill={lit ? "#FFD84D" : "#E6DCAE"}
          stroke="#1F2A44"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}
