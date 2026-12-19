// 정적 OG. 링크 미리보기(REQ-OG-001)의 고정 대표 이미지로 /와 /t/[code]가 같이 쓴다. 방 내용은 넣지 않는다(BR-003)
import { ImageResponse } from "next/og";
import { DefaultOg, OG_SIZE, ogFonts } from "@/lib/og-card";

export const alt = "트꾸하자 — 친구들과 함께 트리를 꾸며요";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(<DefaultOg />, { ...size, fonts: ogFonts });
}
