import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isBanned, loadBanLists } from "./banned";
import { normalizeForBan } from "./text";

// 서버 supabase/tests/006_banned_terms.test.sql과 같은 예문(TC-TREE-004-03, PRD 18 "같은 입력·같은 결과")
const OK = [
  "메리 크리스마스!", "새해 복 많이 받아", "시발점부터 다시 시작하자", "수박씨 발라먹기", "새끼손가락 걸고 약속",
  "미친듯이 행복하자", "트리 미쳤다 너무 예뻐", "반가워 얘들아", "6개월 만이네", "불이 꺼지면 다시 켜줘", "가르쳐 줘서 고마워",
  "돌아갈 때 연락해", "물어보지 말고 그냥 와", "마이애미 가고 싶다", "번호로 연락해", "십팔번 불러줘", "진짜지?", "어색할 때 웃어",
  "고양아 안녕", "이 년 동안 고마웠어", "대걸레", "Alex", "class", "hero", "master", "삐에로", "쓰레기통 비우기", "목숨 걸고 꾸밈",
  "여자지 남자지", "디저트 먹자", "핸드폰으로 찍자", "아빠라고 불러", "알바 끝나고 와",
];
const BAD = [
  "씨발", "ㅅㅂ", "tlqkf", "시 발", "개.새.끼", "18놈", "씨8", "병신아", "좆같네", "미친놈", "보지털", "호로새끼", "꺼져", "닥쳐",
  "지랄하네", "개새끼야", "fuck", "니애미", "엠창", "썅년", "존나 못생김", "애미", "느금마", "sex", "쉐이빙",
];

describe("금칙어 목록", () => {
  it("시드 마이그레이션과 같은 원본(사본 drift 없음)", async () => {
    const sql = readFileSync("supabase/migrations/20261214145853_banned_terms_seed.sql", "utf8");
    const rows = [...sql.matchAll(/\('((?:[^']|'')*)', '(ban|allow)'\)/g)].map((m) => [m[1].replaceAll("''", "'"), m[2]]);
    const lists = await loadBanLists();
    expect(rows.filter(([, k]) => k === "ban").map(([t]) => t).sort()).toEqual([...lists.ban].sort());
    expect(rows.filter(([, k]) => k === "allow").map(([t]) => t).sort()).toEqual([...lists.allow].sort());
    expect(lists.ban).toHaveLength(3896);
    expect(lists.allow).toHaveLength(22);
  });

  it("모든 항목이 정규화된 형태", async () => {
    const { ban, allow } = await loadBanLists();
    expect([...ban, ...allow].filter((t) => normalizeForBan(t) !== t)).toEqual([]);
  });
});

describe("isBanned (서버 006과 같은 입력·같은 결과)", () => {
  it("정상 예문 33개 전부 허용", async () => {
    const lists = await loadBanLists();
    expect(OK.filter((s) => isBanned(s, lists))).toEqual([]);
  });
  it("욕설 예문 25개 전부 거부", async () => {
    const lists = await loadBanLists();
    expect(BAD.filter((s) => !isBanned(s, lists))).toEqual([]);
  });
  it("서버 003·004와 같은 우회 입력", async () => {
    const lists = await loadBanLists();
    expect(["시 발", "시.발!", "시발점에서 시발", "시ㅤ발", "시 발이"].map((s) => isBanned(s, lists))).toEqual([true, true, true, true, true]);
    expect(["시발점", "메리 크리스마스", "시발점에서 만나", ""].map((s) => isBanned(s, lists))).toEqual([false, false, false, false]);
  });
});

describe("버전에 따라 달라지는 글자는 서버에 맡김", () => {
  it("서버가 허용하는 입력을 클라이언트가 막지 않는다(서버 실측 is_banned('시발\\u0363점') = false)", async () => {
    const lists = await loadBanLists();
    expect(isBanned("시발\u0363점", lists)).toBe(false);
  });
  it("ASCII·한글 밖 글자가 섞이면 판정하지 않는다(서버가 ERR-JOIN-003으로 판정)", async () => {
    const lists = await loadBanLists();
    expect(isBanned("시발🎄", lists)).toBe(false);
    expect(isBanned("시발", lists)).toBe(true);
  });
});

describe("normalizeForBan (서버 normalize_for_ban과 같은 결과)", () => {
  it.each([
    ["İ", "i"], // JS toLowerCase는 i+U+0307, 서버는 i
    ["ＡＢ", "ａｂ"], // 전각은 NFC로 바뀌지 않고 전각 소문자가 된다(서버 실측 ａｂ)
    ["a６b", "ab"], // 서버 pg_c_utf8은 ASCII 밖 숫자를 지운다
    ["시​발", "시발"],
    ["é", "é"],
  ])("%j → %j", (input, out) => {
    expect(normalizeForBan(input)).toBe(out);
  });
});
