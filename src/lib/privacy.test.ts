import { describe, expect, it } from "vitest";
import draft from "../../docs/research/개인정보처리방침/초안.md?raw";
import { POLICY, TRANSFERS, parseBlocks, parseInline, publishedPart, type Inline } from "./privacy";

const plain = (xs: Inline[]): string => xs.map((x) => (typeof x === "string" ? x : "b" in x ? plain(x.b) : x.a)).join("");

describe("처리방침 원본", () => {
  it("게시 범위는 제목부터 [분석 설정] 앞까지: 작성 메모·근거 절이 없다", () => {
    const pub = publishedPart(draft);
    expect(pub.startsWith("# 트꾸하자 개인정보 처리방침")).toBe(true);
    expect(pub).not.toContain("작성 메모");
    expect(pub).not.toContain("근거와 미확인 목록");
    expect(pub).not.toContain("[확인 필요");
  });
  it("초안 전체를 모르는 문법 없이 파싱하고 1~17절이 모두 있다", () => {
    const h2 = POLICY.filter((b) => b.t === "h" && b.level === 2).map((b) => plain((b as { text: Inline[] }).text));
    expect(h2).toHaveLength(17);
    expect(h2[0]).toBe("1. 개인정보의 처리 목적");
    expect(h2[16]).toBe("17. 개인정보 처리방침의 변경");
  });
  it("모르는 문법은 예외", () => {
    expect(() => parseBlocks("> 인용")).toThrow();
    expect(() => parseBlocks("| a |\nb")).toThrow();
  });
  it("굵게·링크", () => {
    expect(parseInline("가 **나** [다](https://x.y) 라")).toEqual(["가 ", { b: ["나"] }, " ", { a: "다", href: "https://x.y" }, " 라"]);
  });
  it("§8 국외 이전: GA·Clarity 각각 5개 사항(항목·국가·시기와 방법·받는 자·목적·기간·거부)", () => {
    expect(TRANSFERS.map((r) => r.label)).toEqual([
      "이전하는 항목",
      "이전 국가",
      "이전 시기·방법",
      "이전받는 자(연락처)",
      "이용 목적",
      "보유·이용 기간",
      "거부 방법과 효과",
    ]);
    const row = (l: string) => TRANSFERS.find((r) => r.label === l)!;
    // 다른 절을 가리키던 칸은 그 절의 도구 행으로 펼쳐져 있다
    expect(plain(row("이전하는 항목").ga)).toContain("트리 화면에서는 아무것도 보내지 않음");
    expect(plain(row("이전하는 항목").clarity)).toContain("화면 이용 기록");
    expect(plain(row("보유·이용 기간").ga)).toContain("2개월");
    expect(plain(row("보유·이용 기간").clarity)).toContain("녹화 30일");
    expect(plain(row("이전 시기·방법").clarity)).toBe(plain(row("이전 시기·방법").ga));
    expect(plain(row("이전받는 자(연락처)").clarity)).toContain("Microsoft Corporation");
  });
});
