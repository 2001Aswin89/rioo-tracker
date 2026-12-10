"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

const LINKS = [
  { href: "/", label: "Dashboard" },
  { href: "/tracker", label: "Tracker" },
] as const;

/** Page links that keep the selected month when switching between Dashboard and Tracker. */
export function NavLinks() {
  const pathname = usePathname();
  const month = useSearchParams().get("month");
  return (
    <nav className="flex gap-1 text-sm" aria-label="Pages">
      {LINKS.map((l) => {
        const active = pathname === l.href;
        return (
          <Link
            key={l.href}
            href={month ? `${l.href}?month=${month}` : l.href}
            aria-current={active ? "page" : undefined}
            className={`rounded-md px-3 py-1.5 ${active ? "bg-ink text-white" : "text-sub hover:bg-canvas hover:text-ink"}`}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
