import { isAuthApiError, isAuthRetryableFetchError } from "@supabase/supabase-js";

// PRD 12 에러코드 카탈로그 → PRD 13 문구. RPC는 응답 message에 ERR-ID를 싣는다(PRD 08).
export const ERROR_COPY: Record<string, string> = {
  "ERR-ROOM-001": "트리를 찾을 수 없어요. 링크를 다시 확인해 주세요.",
  "ERR-ROOM-002": "이 트리는 자리가 다 찼어요",
  "ERR-ROOM-003": "올해 트리 시즌이 끝났어요. 함께해 줘서 고마워요!",
  "ERR-JOIN-001": "닉네임은 1~10자로 정해 주세요.",
  "ERR-JOIN-002": "이미 있는 닉네임이에요. 다른 닉네임을 써 주세요.",
  "ERR-JOIN-003": "쓸 수 없는 말이 들어 있어요. 다른 닉네임을 써 주세요.",
  "ERR-JOIN-004": "만 14세 미만은 이용할 수 없어요.",
  "ERR-JOIN-005": "이 브라우저는 이미 이 트리에 다른 닉네임으로 참여했어요.",
  "ERR-AUTH-001": "자동 입력 방지 확인에 실패했어요. 다시 시도해 주세요.",
  "ERR-AUTH-002": "이 기기의 참여 정보가 바뀌었어요. 내 재입장 링크로 다시 들어와 주세요.",
  "ERR-REENTRY-001": "링크가 바뀌었거나 잘못됐어요. 처음 들어온 기기에서 '내 재입장 링크'를 다시 확인해 주세요.",
  "ERR-TREE-001": "친구의 장식은 옮기거나 지울 수 없어요.",
  "ERR-TREE-002": "메시지는 100자까지 쓸 수 있어요.",
  "ERR-TREE-003": "쓸 수 없는 말이 들어 있어요. 다른 말로 바꿔 주세요.",
  "ERR-TREE-004": "장식은 한 사람당 20개까지 달 수 있어요. 하나를 지우면 다시 달 수 있어요.",
  "ERR-TREE-005": "이미 지워진 장식이에요.",
  "ERR-SURVEY-001": "설문 기간이 끝났어요.",
  "ERR-SURVEY-002": "이미 응답했어요. 고마워요!",
  "ERR-RATE-001": "너무 빨라요! 잠시 후 다시 해 주세요.",
  "ERR-SYS-001": "잠시 문제가 생겼어요. 다시 시도해 주세요.",
  "ERR-NET-001": "인터넷 연결을 확인해 주세요.",
};

// RPC 실패 → ERR-ID. 요청 자체가 실패하면 supabase-js가 status 0을 준다(postgrest-js fetch 실패 처리).
export function rpcErrorCode(error: { message: string }, status: number): string {
  if (status === 0 || (typeof navigator !== "undefined" && !navigator.onLine)) return "ERR-NET-001";
  return error.message in ERROR_COPY ? error.message : "ERR-SYS-001";
}

// 익명 로그인 실패 → ERR-ID. Turnstile 검증 실패와 Auth 요청 한도 초과는 ERR-AUTH-001(PRD 12).
export function authErrorCode(error: unknown): string {
  if (isAuthRetryableFetchError(error) || (typeof navigator !== "undefined" && !navigator.onLine)) return "ERR-NET-001";
  if (isAuthApiError(error) && (error.code === "captcha_failed" || error.status === 429)) return "ERR-AUTH-001";
  return "ERR-SYS-001";
}
