import { NextResponse, type NextRequest } from "next/server";
import { isPhone } from "@/lib/device";

// 휴대폰은 모든 화면 대신 PC·태블릿 안내(/pc)를 본다. rewrite라 주소창은 원래 주소(방 링크 등)로 남고, 안내 페이지가 그 주소를 보여 준다.
// 같은 주소가 기기에 따라 다른 HTML이 되므로 Vary: User-Agent로 캐시가 섞이지 않게 한다.
export function proxy(request: NextRequest) {
  const res = isPhone(request.headers.get("user-agent"))
    ? NextResponse.rewrite(new URL("/pc", request.url))
    : NextResponse.next();
  res.headers.set("Vary", "User-Agent");
  return res;
}

export const config = {
  // 처리방침은 휴대폰에서도 읽을 수 있어야 하고, OG 이미지·아이콘은 카카오톡 미리보기에 쓰인다. 확장자 있는 파일은 정적 파일이다
  matcher: ["/((?!privacy|pc|_next|opengraph-image|icon|apple-icon|favicon|.*\\..*).*)"],
};
