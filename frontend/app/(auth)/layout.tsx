import Link from "next/link";
import { LogoMark } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <header className="flex items-center justify-between px-5 py-6 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <LogoMark size={28} />
          <span className="font-display text-xl font-bold tracking-[-0.02em]">
            PickupFooty
          </span>
        </Link>
        <ThemeToggle />
      </header>
      <main className="flex flex-grow justify-center px-5 pb-10 sm:px-6">
        <div className="w-full max-w-[400px]">{children}</div>
      </main>
    </div>
  );
}
