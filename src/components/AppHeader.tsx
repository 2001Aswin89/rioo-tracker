import Link from "next/link";
import { Suspense } from "react";
import { logout } from "@/app/actions";
import { formatMonth, monthOf, shiftMonth, todayISO } from "@/lib/dates";
import { NavLinks } from "./NavLinks";

/** Header for the team pages: brand, client, page links, month switcher, sign out. */
export function AppHeader({ clientName, month, path }: { clientName: string; month: string; path: "/" | "/tracker" }) {
  const current = monthOf(todayISO());
  const q = (m: string) => (m === current ? path : `${path}?month=${m.slice(0, 7)}`);
  const showLogout = Boolean(process.env.TEAM_PASSCODE);

  return (
    <header className="border-b border-line bg-card">
      {/* phones: brand + month on the first line, page links + sign out on the second */}
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 sm:gap-x-6 sm:px-6 sm:py-3">
        <Link href="/" className="flex items-baseline gap-2">
          <span className="text-lg font-bold tracking-tight">RIOO</span>
          <span className="hidden text-sm text-sub sm:inline">Tracker</span>
        </Link>
        <span className="hidden h-5 w-px bg-line md:block" aria-hidden />
        <span className="hidden text-sm font-medium md:inline">{clientName}</span>

        <div className="order-3 flex w-full items-center justify-between sm:order-none sm:w-auto">
          <Suspense fallback={<span className="w-44" />}>
            <NavLinks />
          </Suspense>
          {showLogout ? (
            <form action={logout} className="sm:hidden">
              <button className="rounded-md px-2 py-1 text-sm text-sub hover:bg-canvas hover:text-ink">Sign out</button>
            </form>
          ) : null}
        </div>

        <div className="ml-auto flex items-center gap-1 text-sm">
          <Link href={q(shiftMonth(month, -1))} className="rounded-md px-2 py-1 text-sub hover:bg-canvas hover:text-ink" aria-label="Previous month">
            ←
          </Link>
          <span className="min-w-24 text-center font-medium sm:min-w-32">{formatMonth(month)}</span>
          <Link href={q(shiftMonth(month, 1))} className="rounded-md px-2 py-1 text-sub hover:bg-canvas hover:text-ink" aria-label="Next month">
            →
          </Link>
          {month !== current ? (
            <Link href={path} className="ml-1 rounded-md px-2 py-1 text-xs text-sub hover:bg-canvas hover:text-ink">
              Today
            </Link>
          ) : null}
          {showLogout ? (
            <form action={logout} className="ml-3 hidden sm:block">
              <button className="rounded-md px-2 py-1 text-sub hover:bg-canvas hover:text-ink">Sign out</button>
            </form>
          ) : null}
        </div>
      </div>
    </header>
  );
}
