// 닉네임·메시지 즉시 검사(BR-005·BR-007). 판정 기준은 서버(private.strip_invisible·trim_text·grapheme_length)이며
// 이 파일은 같은 결과를 내도록 맞춘 사본이다. 서버 목록을 바꾸면 여기도 같이 바꾼다(PRD 10 「보이지 않는 문자」).

const INVISIBLE =
  /[­ᅟᅠ​‌‎‏‪-‮⁠⁦-⁩ㅤ﻿ﾠ]/g;

// 서버 \s(pg_c_utf8)는 U+0085를 공백으로 보지만 JS \s는 아니어서 추가한다(2026-12-15 전 코드포인트 대조).
// 반대로 JS만 공백으로 보는 U+FEFF는 INVISIBLE에서 먼저 지워지므로 결과가 같다.
const EDGE_SPACE = /^[\s\u0085]+|[\s\u0085]+$/g;

// ZWJ·변형 선택자는 이모지 연결에 필요해 지우지 않지만, 이것만 남으면 보이는 글자가 없다.
const JOINERS = /[‍︀-️]/g;

const segmenter = new Intl.Segmenter("ko", { granularity: "grapheme" });

export function stripInvisible(s: string): string {
  return s.replace(INVISIBLE, "");
}

export function trimText(s: string): string {
  const t = stripInvisible(s).replace(EDGE_SPACE, "");
  return t.replace(JOINERS, "") === "" ? "" : t;
}

export function graphemeLength(s: string): number {
  return [...segmenter.segment(s.normalize("NFC"))].length;
}
