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

// 금칙어 정규화(BR-007 판정 1항). 서버 private.normalize_for_ban과 같은 순서:
// NFC → 보이지 않는 문자 제거 → 문자(Alphabetic)·ASCII 숫자만 → 소문자.
// 소문자 변환 뒤 한 번 더 거르는 이유: JS toLowerCase('İ')는 'i'+U+0307(결합 점) 2글자인데 서버 lower()는 'i'다.
// 전 코드포인트 대조(2026-12-16, Node 26): 남는 차이 9,034자는 JS만 남기고 서버는 지우는 글자다(51개 구간).
// 서버 Unicode 15.1과 Node 17.0의 Alphabetic 범위 차이로 보인다(추정). 브라우저마다 Unicode 버전이 달라 차이 구간도 다르다.
// 이런 글자가 allow 항목 안에 끼면 클라이언트가 서버보다 엄격해진다(실측: '시발\u0363점' 서버 허용, 클라이언트 차단).
// 그래서 판정은 banned.ts에서 판정이 버전과 무관한 글자(ASCII·한글)로만 된 입력에만 쓴다.
const NOT_ALNUM = /[^\p{Alphabetic}0-9]/gu;

export function normalizeForBan(s: string): string {
  return stripInvisible(s.normalize("NFC")).replace(NOT_ALNUM, "").toLowerCase().replace(NOT_ALNUM, "");
}

// ASCII 출력 문자·공백·한글 자모·호환 자모·완성형만으로 된 입력. 이 글자들은 Unicode 버전과 관계없이
// 서버와 JS의 문자/숫자 판정·소문자 변환·NFC 결과가 같다(위 대조에서 차이 0).
const VERSION_STABLE = /^[\x20-\x7E\s\u1100-\u11FF\u3131-\u318E\uAC00-\uD7A3]*$/u;

export function isVersionStable(s: string): boolean {
  return VERSION_STABLE.test(stripInvisible(s));
}
