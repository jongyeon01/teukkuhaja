import { isVersionStable, normalizeForBan } from "./text";

// 금칙어 클라이언트 판정(PRD 10 「금칙어 판정」 5항). 기준은 서버 private.is_banned이고 이 판정은 즉시 피드백용이다.
// 목록은 시드 마이그레이션과 같은 원본 파일을 쓴다(사본 금지). banned.test.ts가 둘이 같은지 검사한다.
export type BanLists = { ban: string[]; allow: string[] };

const lines = (s: string) => s.split("\n").filter(Boolean);

let loading: Promise<BanLists> | null = null;

// 목록(약 38KB)은 첫 제출 때만 내려받는다.
export function loadBanLists(): Promise<BanLists> {
  loading ??= Promise.all([
    import("../../docs/research/금칙어-목록/data/ban.txt?raw"),
    import("../../docs/research/금칙어-목록/data/allow.txt?raw"),
  ]).then(([b, a]) => ({ ban: lines(b.default), allow: lines(a.default) }));
  loading.catch(() => {
    loading = null;
  });
  return loading;
}

// ban 항목이 부분 문자열로 있고 그 위치가 allow 항목 구간 안이 아니면 금칙어(서버와 같은 규칙).
// ASCII·한글 밖 글자가 있으면 판정하지 않고 false(서버에 맡김): 그런 글자는 Unicode 버전에 따라
// 서버와 결과가 달라질 수 있어, 클라이언트가 서버보다 엄격해지는 일(정상 입력 차단)을 막는다(text.ts 참고).
export function isBanned(text: string, { ban, allow }: BanLists): boolean {
  if (!isVersionStable(text)) return false;
  const s = normalizeForBan(text);
  if (!s) return false;
  const allowSpans: [number, number][] = [];
  for (const a of allow) {
    for (let i = s.indexOf(a); i !== -1; i = s.indexOf(a, i + 1)) allowSpans.push([i, i + a.length]);
  }
  for (const t of ban) {
    for (let p = s.indexOf(t); p !== -1; p = s.indexOf(t, p + 1)) {
      if (!allowSpans.some(([i, j]) => i <= p && p + t.length <= j)) return true;
    }
  }
  return false;
}

// 목록을 못 불러오면 클라이언트 검사를 건너뛰고 서버 판정(ERR-JOIN-003)에 맡긴다.
export async function checkBanned(text: string): Promise<boolean> {
  try {
    return isBanned(text, await loadBanLists());
  } catch {
    return false;
  }
}
