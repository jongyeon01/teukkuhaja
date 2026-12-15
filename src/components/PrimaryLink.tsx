import Link from "next/link";

// DESIGN.md Button 주요: 빨간 스티커, 화면당 1개
export function PrimaryLink({ href, children, className = "" }: { href: string; children: React.ReactNode; className?: string }) {
  return (
    <Link
      href={href}
      className={`flex h-14 w-full items-center justify-center rounded-xl bg-primary font-hand text-button text-on-primary shadow-sticker focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink ${className}`}
    >
      {children}
    </Link>
  );
}
