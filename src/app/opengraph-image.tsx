// 정적 OG. 링크 미리보기(REQ-OG-001)의 고정 대표 이미지로 /와 /t/[code]가 같이 쓴다. 방 내용은 넣지 않는다(BR-003)
// og:image 주소의 ?해시는 vinext가 이 파일 내용으로만 만든다. og-card.tsx만 바꾸면 주소가 그대로라 카카오가 예전 이미지를 쓴다.
// 카드를 바꿀 때는 아래 카드 버전 주석의 숫자를 올린다(파일 내용이 바뀌어 주소가 새로 나온다). 카드 버전: 1
import { ImageResponse } from "next/og";
import { DefaultOg, OG_SIZE, ogFonts } from "@/lib/og-card";

export const alt = "트꾸하자 — 친구들과 함께 트리를 꾸며요";
export const size = OG_SIZE;
export const contentType = "image/png";

// Workers에서는 vinext가 응답을 스트림으로 감싸 Content-Length 없이 나간다(scored는 Vercel에서 길이가 붙는다).
// 버퍼에 받아 new Response로 돌려줘도 그대로였다(로컬 vite preview 확인)
export default function Image() {
  return new ImageResponse(<DefaultOg />, { ...size, fonts: ogFonts });
}
