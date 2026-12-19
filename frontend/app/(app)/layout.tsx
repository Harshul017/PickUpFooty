import Link from "next/link";
import { LogoMark } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AppNav } from "@/components/AppNav";
import { LogoutButton } from "@/components/LogoutButton";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-paper lg:flex-row">
      {/* Sidebar on a laptop, header strip on a phone. Never sticky and never
          100vh, so it stacks cleanly at narrow widths. */}
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4 lg:w-[240px] lg:flex-col lg:items-stretch lg:gap-6 lg:border-r lg:border-b-0 lg:px-6 lg:py-7">
        <Link href="/matches" className="flex items-center gap-2.5">
          <LogoMark size={26} />
          <span className="font-display text-[19px] font-bold tracking-[-0.02em]">
            PickupFooty
          </span>
        </Link>

        <AppNav className="hidden lg:flex" />

        <div className="flex items-center gap-2 lg:flex-col lg:items-start lg:gap-4">
          <ThemeToggle />
          <LogoutButton />
        </div>
      </div>

      <main className="flex-grow pb-24 lg:pb-10">{children}</main>

      {/* Bottom bar on a phone only. */}
      <AppNav
        variant="bar"
        className="fixed inset-x-0 bottom-0 border-t border-line bg-surface lg:hidden"
      />
    </div>
  );
}
