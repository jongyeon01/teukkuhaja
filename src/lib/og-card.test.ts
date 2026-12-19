import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { BRAND, HEADLINE, OG_FONT_FILES, SUB } from "./og-card";

// og-card.tsx는 Workers에서 파일을 못 읽어 글꼴 조각을 고정 import한다. 문구가 바뀌면 필요한 조각을 여기서 다시 계산해 맞는지 본다
function pieces(pkg: string, weight: number, text: string) {
  const dir = join(process.cwd(), "node_modules/@fontsource", pkg);
  const css = readFileSync(join(dir, `${weight}.css`), "utf8");
  const need = [...new Set([...text].filter((c) => c.trim()))].map((c) => c.codePointAt(0)!);
  const files: string[] = [];
  for (const block of css.split("@font-face").slice(1)) {
    const file = block.match(/url\(\.\/files\/([^)]+\.woff)\)/)?.[1];
    const range = block.match(/unicode-range:\s*([^;]+);/)?.[1];
    if (!file || !range) continue;
    const spans = range.split(",").map((s) => s.trim().replace("U+", "").split("-").map((h) => parseInt(h, 16)));
    if (need.some((cp) => spans.some(([a, b = a]) => cp >= a && cp <= b))) files.push(file);
  }
  return files.map((f) => readFileSync(join(dir, "files", f)).toString("base64")).sort();
}
const payload = (dataUrl: string) => dataUrl.slice(dataUrl.indexOf(",") + 1);

describe("OG 카드 글꼴 조각", () => {
  it("Gaegu 조각이 로고·헤드라인 글자를 정확히 덮는다", () => {
    expect(OG_FONT_FILES.gaegu.map(payload).sort()).toEqual(pieces("gaegu", 700, BRAND + HEADLINE.join("")));
  });
  it("IBM Plex 조각이 보조 문구 글자를 정확히 덮는다", () => {
    expect(OG_FONT_FILES.plex.map(payload).sort()).toEqual(pieces("ibm-plex-sans-kr", 600, SUB));
  });
});
