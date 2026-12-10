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
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-baseline gap-2">
          <span className="text-lg font-bold tracking-tight">RIOO</span>
          <span className="text-sm text-sub">Tracker</span>
        </Link>
        <span className="hidden h-5 w-px bg-line sm:block" aria-hidden />
        <span className="text-sm font-medium">{clientName}</span>

        <Suspense fallback={<span className="w-44" />}>
          <NavLinks />
        </Suspense>

        <div className="ml-auto flex items-center gap-1 text-sm">
          <Link href={q(shiftMonth(month, -1))} className="rounded-md px-2 py-1 text-sub hover:bg-canvas hover:text-ink" aria-label="Previous month">
            ←
          </Link>
          <span className="min-w-32 text-center font-medium">{formatMonth(month)}</span>
          <Link href={q(shiftMonth(month, 1))} className="rounded-md px-2 py-1 text-sub hover:bg-canvas hover:text-ink" aria-label="Next month">
            →
          </Link>
          {showLogout ? (
            <form action={logout} className="ml-3">
              <button className="rounded-md px-2 py-1 text-sub hover:bg-canvas hover:text-ink">Sign out</button>
            </form>
          ) : null}
        </div>
      </div>
    </header>
  );
}
