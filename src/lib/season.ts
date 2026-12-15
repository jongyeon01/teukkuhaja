import { useSyncExternalStore } from "react";

// BR-010. 서버 private.season_end_at()과 같은 값이어야 한다.
export const SEASON_NOTICE_AT = new Date("2027-01-24T00:00:00+09:00");
export const SEASON_END_AT = new Date("2027-02-01T00:00:00+09:00");

export type SeasonPhase = "open" | "notice" | "ended";

export function seasonPhase(now: Date): SeasonPhase {
  if (now >= SEASON_END_AT) return "ended";
  if (now >= SEASON_NOTICE_AT) return "notice";
  return "open";
}

const noop = () => () => {};

// PRD SCR-001 §8: 판정은 기기 시계 기준. 서버 렌더링은 시각을 알 수 없어 "open"으로 그리고,
// 하이드레이션 직후 기기 시계 값으로 바꾼다(useSyncExternalStore의 서버 스냅샷 → 클라이언트 스냅샷).
export function useSeasonPhase(): SeasonPhase {
  return useSyncExternalStore(noop, () => seasonPhase(new Date()), () => "open");
}
