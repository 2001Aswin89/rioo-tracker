import Link from "next/link";
import type { Row } from "@/lib/board";
import { matches, SHOWS, trackerHref, type Show } from "@/lib/filters";
import type { TeamMember } from "@/lib/types";

/** Filter chips for the tracker: what to show, and whose posts. Plain links, so they work without JavaScript. */
export function FilterBar({ rows, team, show, owner, month }: { rows: Row[]; team: TeamMember[]; show: Show; owner: string | null; month: string | null }) {
  const chip = (active: boolean) =>
    `inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1 text-sm ${active ? "border-ink bg-ink text-white" : "border-line bg-card text-ink hover:border-ink/40"}`;
  const count = (s: Show, o: string | null) => rows.filter((r) => matches(r, s, o)).length;

  return (
    <div className="space-y-2" role="navigation" aria-label="Filter posts">
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {SHOWS.map((s) => (
          <Link key={s.id} href={trackerHref({ month, show: s.id, owner })} className={chip(show === s.id)} aria-current={show === s.id ? "true" : undefined}>
            {s.label}
            <span className={`text-xs tabular-nums ${show === s.id ? "text-white/70" : "text-sub"}`}>{count(s.id, owner)}</span>
          </Link>
        ))}
      </div>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        <Link href={trackerHref({ month, show })} className={chip(!owner)} aria-current={!owner ? "true" : undefined}>
          Everyone
        </Link>
        {team.map((t) => (
          <Link key={t.id} href={trackerHref({ month, show, owner: t.id })} className={chip(owner === t.id)} aria-current={owner === t.id ? "true" : undefined}>
            {t.name}
            <span className={`text-xs tabular-nums ${owner === t.id ? "text-white/70" : "text-sub"}`}>{count(show, t.id)}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
