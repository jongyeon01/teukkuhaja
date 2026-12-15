import Link from "next/link";

export function SiteHeader() {
  return (
    <header className="px-[clamp(20px,4vw,48px)] py-[18px]">
      <Link href="/" className="font-hand text-[28px] font-bold leading-none">
        트꾸하자
      </Link>
    </header>
  );
}
