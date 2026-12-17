// 개인정보 처리방침의 원본은 docs/research/개인정보처리방침/초안.md 한 곳이다(REQ-PRIV-001).
// /privacy 본문과 동의 배너의 국외 이전 표(CPY-MEAS-006, 처리방침 §8과 같아야 함)를 모두 여기서 만든다.
// 초안에서 쓰는 마크다운만 다루는 작은 파서다. 모르는 문법이 나오면 예외를 던져 테스트·빌드에서 드러나게 한다.
import draft from "../../docs/research/개인정보처리방침/초안.md?raw";

export type Inline = string | { b: Inline[] } | { a: string; href: string };
export type Block =
  | { t: "h"; level: 1 | 2 | 3; text: Inline[] }
  | { t: "p"; text: Inline[] }
  | { t: "table"; head: Inline[][]; rows: Inline[][][] }
  | { t: "ul" | "ol"; items: { text: Inline[]; sub: Inline[][] }[] };

const START = "# 트꾸하자 개인정보 처리방침";
// 본문에도 "[분석 설정]"이라는 글자가 나오므로(§8·§12) 줄 맨 앞의 표시만 끝으로 본다
const END = "\n[분석 설정]";

// 게시 범위: 제목부터 [분석 설정] 표시 앞까지(작성 메모·근거 절 제외)
export function publishedPart(md: string): string {
  const s = md.indexOf(START);
  const e = md.indexOf(END, s);
  if (s < 0 || e < 0) throw new Error("privacy draft markers not found");
  return md.slice(s, e).trim();
}

export function parseInline(s: string): Inline[] {
  const out: Inline[] = [];
  const re = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)]+)\)/g;
  let last = 0;
  for (let m; (m = re.exec(s)); ) {
    if (m.index > last) out.push(s.slice(last, m.index));
    if (m[1] !== undefined) out.push({ b: parseInline(m[1]) });
    else out.push({ a: m[2], href: m[3] });
    last = re.lastIndex;
  }
  if (last < s.length) out.push(s.slice(last));
  return out;
}

const cells = (line: string) =>
  line
    .trim()
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((c) => parseInline(c.trim()));

export function parseBlocks(md: string): Block[] {
  const lines = md.split("\n");
  const out: Block[] = [];
  for (let i = 0; i < lines.length; ) {
    const line = lines[i];
    if (!line.trim() || line.trim() === "---") {
      i++;
      continue;
    }
    const h = /^(#{1,3}) (.+)$/.exec(line);
    if (h) {
      out.push({ t: "h", level: h[1].length as 1 | 2 | 3, text: parseInline(h[2]) });
      i++;
      continue;
    }
    if (line.startsWith("|")) {
      const head = cells(line);
      if (!/^\|[\s:|-]+\|$/.test(lines[i + 1]?.trim() ?? "")) throw new Error(`table without separator: ${line}`);
      const rows: Inline[][][] = [];
      for (i += 2; lines[i]?.startsWith("|"); i++) rows.push(cells(lines[i]));
      out.push({ t: "table", head, rows });
      continue;
    }
    const li = /^(- |\d+\. )(.+)$/.exec(line);
    if (li) {
      const t = li[1] === "- " ? "ul" : "ol";
      const items: { text: Inline[]; sub: Inline[][] }[] = [];
      while (i < lines.length) {
        const top = /^(- |\d+\. )(.+)$/.exec(lines[i]);
        const sub = /^ {2,}- (.+)$/.exec(lines[i]);
        if (top && (top[1] === "- ") === (t === "ul")) items.push({ text: parseInline(top[2]), sub: [] });
        else if (sub && items.length) items[items.length - 1].sub.push(parseInline(sub[1]));
        else break;
        i++;
      }
      out.push({ t, items });
      continue;
    }
    if (/^\s|^>|^```|^\*\s|^\+\s/.test(line)) throw new Error(`unsupported markdown: ${line}`);
    out.push({ t: "p", text: parseInline(line) });
    i++;
  }
  return out;
}

const plain = (xs: Inline[]): string =>
  xs.map((x) => (typeof x === "string" ? x : "b" in x ? plain(x.b) : x.a)).join("");

// §8 국외 이전 표에서 Google Analytics·Microsoft Clarity 열만(동의 배너 "자세히 보기", 개인정보 보호법 제28조의8제2항)
export type TransferRow = { label: string; ga: Inline[]; clarity: Inline[] };
export function transferRows(blocks: Block[]): TransferRow[] {
  const i = blocks.findIndex((b) => b.t === "h" && plain(b.text).startsWith("8. 개인정보의 국외 이전"));
  const table = blocks.slice(i + 1).find((b) => b.t === "table");
  if (i < 0 || !table || table.t !== "table") throw new Error("§8 table not found");
  const col = (name: string) => table.head.findIndex((c) => plain(c) === name);
  const ga = col("Google Analytics");
  const cl = col("Microsoft Clarity");
  if (ga < 0 || cl < 0) throw new Error("§8 columns not found");
  // 배너는 처리방침 다른 절을 볼 수 없는 자리라, 다른 절을 가리키는 칸은 그 절의 해당 도구 행으로 펼친다.
  // "2-4의 … 항목" → §2-4 표, "4번 표 참고" → §4 표. "같음"은 바로 왼쪽(GA) 칸과 같다는 뜻이다
  const lookup = (heading: string, tool: string) => {
    const at = blocks.findIndex((b) => b.t === "h" && plain(b.text).startsWith(heading));
    const t = blocks.slice(at + 1).find((b) => b.t === "table");
    const row = t?.t === "table" ? t.rows.find((r) => plain(r[0]) === tool) : undefined;
    if (at < 0 || !row) throw new Error(`${heading} row for ${tool} not found`);
    return row[1];
  };
  const expand = (cell: Inline[], tool: string): Inline[] => {
    const text = plain(cell);
    if (/^2-4의 .+ 항목$/.test(text)) return lookup("2-4.", tool);
    if (text === "4번 표 참고") return lookup("4. 개인정보의 처리 및 보유 기간", tool);
    return cell;
  };
  return table.rows
    .filter((r) => plain(r[0]) !== "이전 근거")
    .map((r) => ({
      label: plain(r[0]),
      ga: expand(r[ga], "Google Analytics"),
      clarity: expand(plain(r[cl]) === "같음" ? r[ga] : r[cl], "Microsoft Clarity"),
    }));
}

// 모듈을 처음 불러올 때 한 번만 파싱한다(Workers 요청당 CPU 10ms, OQ-019)
export const POLICY: Block[] = parseBlocks(publishedPart(draft));
export const TRANSFERS: TransferRow[] = transferRows(POLICY);
