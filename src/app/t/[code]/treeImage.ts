// SCR-004 트리 이미지(REQ-SHARE-003). 화면에 이미 그려진 트리·장식 SVG를 한 장의 SVG로 합쳐 PNG로 만든다.
// 화면에 보이는 장식(숨김 제외)과 조명 상태만 담고, 닉네임·메시지·커서·UI는 넣지 않는다(SVG 안에 글자가 없다).
// 라이브러리 없이 브라우저 기능만 쓴다. Chromium·WebKit에서 SVG 필터 적용과 canvas 비오염(그린 뒤 인코딩 성공)을 실측했다(2026-12-16).

export const IMAGE_W = 1080;
export const IMAGE_H = 1350;
// 트리 영역은 화면과 같은 4:5다. 위·아래·좌우 여백을 두고 가운데에 놓는다
const PAD = 90;
const GRID = 48;

export type ImageOrnament = { id: string; x: number; y: number; tilt: number };

// 화면의 스티커 칼선은 CSS drop-shadow라 직렬화되지 않는다. 이미지에서는 같은 모양을 이렇게 만든다(DESIGN.md: 트리 5px, 장식 2px).
// - 흰 테두리: 같은 도형을 흰색 두꺼운 선으로 한 번 더 그려 뒤에 깐다. feMorphology(dilate)로 만들면 장식 100개 기준
//   PNG 인코딩이 15ms → 620ms로 늘었다(로컬 측정). 선으로 그리면 거의 들지 않는다.
// - 그림자: 묶음마다 흐림 필터 1번(흐림은 싸다, 같은 측정에서 약 40ms)
const CUT_CSS = `.cut *{fill:#FFFFFF!important;stroke:#FFFFFF!important;stroke-linejoin:round!important;stroke-linecap:round!important;stroke-dasharray:none!important;stroke-opacity:1!important;fill-opacity:1!important;filter:none!important}
.cut-t *{stroke-width:6px!important}.cut-o *{stroke-width:3.6px!important}
.cut [fill="none"]{fill:none!important}.cut-o [fill="none"]{stroke-width:9.6px!important}`;
// 선만 있는 도형(사탕 지팡이: fill="none", 선 6)은 채우면 갈고리 안쪽이 흰 쐐기로 메워지고, 3.6px 선으로는 테두리가 안 보인다.
// 채우지 않고 선을 6 + 3.6만큼 굵게 그린다(390px 생성 이미지를 4배 확대해 확인)
function shadow(id: string, blur: number) {
  return `<filter id="${id}" x="-20%" y="-20%" width="140%" height="140%">
  <feGaussianBlur in="SourceAlpha" stdDeviation="${blur}" result="b"/><feOffset in="b" dy="${blur}" result="o"/>
  <feFlood flood-color="#1F2A44" flood-opacity="0.22"/><feComposite in2="o" operator="in" result="s"/>
  <feMerge><feMergeNode in="s"/><feMergeNode in="SourceGraphic"/></feMerge>
</filter>`;
}

// 직렬화한 SVG의 바깥 <svg> 속성(크기·class 등)을 버리고 안쪽만 새 위치에 넣는다
function inner(svg: SVGSVGElement) {
  const s = new XMLSerializer().serializeToString(svg);
  return s.slice(s.indexOf(">") + 1, s.lastIndexOf("</svg>"));
}

// 같은 id(예: tree-glow)가 여러 번 들어가면 첫 정의만 쓰이므로 장식마다 접두어를 붙인다
const prefixIds = (s: string, p: string) => s.replace(/id="([^"]+)"/g, `id="${p}$1"`).replace(/url\(#([^)]+)\)/g, `url(#${p}$1)`);

export function buildTreeSvg(canvasEl: HTMLElement, orns: ImageOrnament[]): string {
  const tree = canvasEl.querySelector<SVGSVGElement>(":scope > svg");
  if (!tree) throw new Error("tree svg not found");
  const box = canvasEl.getBoundingClientRect();
  const treeW = IMAGE_W - PAD * 2;
  const treeH = treeW * (400 / 320);
  const top = (IMAGE_H - treeH) / 2;
  const parts: string[] = [];
  for (const [i, o] of orns.entries()) {
    const el = canvasEl.querySelector<HTMLElement>(`[data-ornament="${CSS.escape(o.id)}"]`);
    const svg = el?.querySelector<SVGSVGElement>("svg");
    if (!el || !svg) continue;
    // 결정 3: 장식 크기는 지금 화면의 "마커 폭 ÷ 트리 영역 폭" 비율을 그대로 쓴다(휴대폰·데스크톱 모두 내 화면과 같게)
    const size = (el.offsetWidth / box.width) * treeW;
    const cx = PAD + o.x * treeW;
    const cy = top + o.y * treeH;
    const body = inner(svg);
    parts.push(
      `<g transform="translate(${cx} ${cy}) rotate(${o.tilt}) translate(${-size / 2} ${-size / 2})">` +
        `<svg width="${size}" height="${size}" viewBox="0 0 40 40" overflow="visible">` +
        `<g class="cut cut-o">${prefixIds(body, `c${i}-`)}</g>${prefixIds(body, `o${i}-`)}</svg></g>`,
    );
  }
  const grid = `<pattern id="grid" width="${GRID}" height="${GRID}" patternUnits="userSpaceOnUse">
  <path d="M ${GRID} 0 L 0 0 0 ${GRID}" fill="none" stroke="#DCE6EF" stroke-width="2"/></pattern>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${IMAGE_W}" height="${IMAGE_H}" viewBox="0 0 ${IMAGE_W} ${IMAGE_H}">
<defs><style>${CUT_CSS}</style>${grid}${shadow("sh-t", 10)}${shadow("sh-o", 4)}</defs>
<rect width="100%" height="100%" fill="#FBFCF8"/><rect width="100%" height="100%" fill="url(#grid)"/>
<g filter="url(#sh-t)"><svg x="${PAD}" y="${top}" width="${treeW}" height="${treeH}" viewBox="0 0 320 400" overflow="visible"><g class="cut cut-t">${prefixIds(inner(tree), "c-")}</g>${inner(tree)}</svg></g>
<g filter="url(#sh-o)">${parts.join("\n")}</g>
</svg>`;
}

export async function svgToPng(svg: string): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    const img = new Image();
    await new Promise<void>((ok, no) => {
      img.onload = () => ok();
      img.onerror = () => no(new Error("svg image load failed"));
      img.src = url;
    });
    const c = document.createElement("canvas");
    c.width = IMAGE_W;
    c.height = IMAGE_H;
    const ctx = c.getContext("2d");
    if (!ctx) throw new Error("no 2d context");
    ctx.drawImage(img, 0, 0);
    // toDataURL로 바로 인코딩한다. Chromium에서 toBlob은 시트가 열린 직후 같은 이미지가 20ms~1.6초로 들쭉날쭉했다
    // (로컬 측정, 유휴 시간까지 인코딩을 미루는 것으로 추정). toDataURL은 그 자리에서 끝난다
    const dataUrl = c.toDataURL("image/png");
    if (!dataUrl.startsWith("data:image/png")) throw new Error("png encode failed");
    const bin = atob(dataUrl.slice(dataUrl.indexOf(",") + 1));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: "image/png" });
  } finally {
    URL.revokeObjectURL(url);
  }
}

// 인앱 브라우저는 <a download>가 막히는 경우가 많다(OQ-008, 실기기 미확인). 이미지 표시 + 길게 눌러 저장 안내로 대신한다
const IN_APP = /KAKAOTALK|NAVER\(inapp|Line\/|Instagram|FBA[NV]|FB_IAB|DaumApps|everytimeApp|BAND\//i;
export const isInApp = (ua: string) => IN_APP.test(ua);
