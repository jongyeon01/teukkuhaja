// 휴대폰이면 안내 페이지로 막는다(PC·태블릿 전용, 사용자 결정 2026-12-22).
// MDN 권장대로 UA의 "Mobi"로 판별한다. iPad 카카오톡 인앱 UA에도 "Mobile"이 들어가므로 iPad·Tablet은 따로 뺀다.
// iPadOS Safari는 Mac UA를, Android 태블릿 Chrome은 "Mobile" 없는 UA를 보내 그대로 통과한다.
export function isPhone(ua: string | null): boolean {
  if (!ua) return false;
  return /Mobi/.test(ua) && !/iPad|Tablet/.test(ua);
}
