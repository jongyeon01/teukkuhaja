import { describe, expect, it } from "vitest";
import { graphemeLength, stripInvisible, trimText } from "./text";

// 서버(private.strip_invisible·trim_text·grapheme_length)와 같은 결과여야 한다(PRD 10 「보이지 않는 문자」).
// 입력은 supabase/tests/003_rpc_entry.test.sql과 같게 둔다. 보이지 않는 문자는 검토 시 보이도록 \u 이스케이프로 쓴다.

describe("graphemeLength", () => {
  it.each([
    ["민지", 2],
    ["👨‍👩‍👧", 1],
    ["👩🏽‍💻", 1],
    ["1️⃣", 1],
    ["🇰🇷", 1],
    ["❤️", 1],
    ["é", 1],
    ["가나다라마바사아자차", 10],
    ["가나다라마바사아자차카", 11],
    ["😀😀😀😀😀😀😀😀😀😀", 10],
  ])("%s → %i", (s, n) => {
    expect(graphemeLength(s)).toBe(n);
  });
});

describe("stripInvisible", () => {
  it("제로폭·한글 채움·방향 제어·소프트 하이픈을 지운다", () => {
    expect(stripInvisible("​나ㅤ무‌‮­ᅟᅠﾠ⁠﻿")).toBe("나무");
  });
  it("ZWJ·변형 선택자는 남긴다", () => {
    expect(stripInvisible("👨‍👩‍👧❤️")).toBe("👨‍👩‍👧❤️");
  });
});

describe("trimText", () => {
  it("보이지 않는 문자를 지운 뒤 앞뒤 공백을 지운다", () => {
    expect(trimText("​ 나ㅤ무 　")).toBe("나무");
  });
  // 2026-12-15 전 코드포인트 대조: 서버 \s(pg_c_utf8)는 U+0085를 공백으로 보고 JS \s는 아니다
  it("U+0085도 서버처럼 공백으로 지운다", () => {
    expect(trimText("\u0085민지\u0085")).toBe("민지");
  });
  it.each([
    ["ㅤㅤ"],
    ["​ ⁠﻿"],
    ["‮‍️"],
    ["   "],
  ])("보이는 글자가 없으면 빈 문자열: %j", (s) => {
    expect(trimText(s)).toBe("");
  });
});

// TC-ENTRY-001-01~02: 닉네임 1~10자(BR-005)
describe("닉네임 길이", () => {
  const len = (s: string) => graphemeLength(trimText(s));
  it("1자·10자는 범위 안", () => {
    expect(len("가")).toBe(1);
    expect(len(" 가나다라마바사아자차 ")).toBe(10);
  });
  it("공백만은 0자, 11자는 범위 밖", () => {
    expect(len("   ")).toBe(0);
    expect(len("가나다라마바사아자차카")).toBe(11);
  });
});
