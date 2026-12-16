import Link from "next/link";

export function SiteHeader({ children }: { children?: React.ReactNode }) {
  return (
    <header className="flex items-center justify-between gap-4 px-[clamp(20px,4vw,48px)] py-[18px]">
      <Link href="/" className="font-hand text-[28px] font-bold leading-none">
        트꾸하자
      </Link>
      {children}
    </header>
  );
}
