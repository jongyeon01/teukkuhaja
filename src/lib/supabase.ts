import { createClient } from "@supabase/supabase-js";

// 익명 세션은 브라우저에서만 쓴다(PRD 16: 토큰은 supabase-js 기본 저장소인 localStorage).
// 서버 렌더링에서 세션을 읽을 일이 없어 @supabase/ssr 쿠키 클라이언트는 두지 않는다.
export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
);
