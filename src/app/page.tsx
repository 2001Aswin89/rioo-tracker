import { Suspense } from "react";
import { PageSkeleton } from "@/components/PageSkeleton";
import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { HealthBadge, TypeTag } from "@/components/Badges";
import { CopyLink } from "@/components/CopyLink";
import { RetainerBar } from "@/components/RetainerBar";
import { AutomationCard } from "@/components/AutomationCard";
import { loadBoard, type Row } from "@/lib/board";
import { addDays, formatDay, formatWeekday, monthOf, relativeDay } from "@/lib/dates";
import { trackerHref } from "@/lib/filters";

export const metadata = { title: "Dashboard" };

async function Dashboard({ searchParams }: PageProps<"/">) {
  const { month: m } = await searchParams;
  const { client, rows, today, month } = await loadBoard(typeof m === "string" ? m : undefined);

  const open = rows.filter((r) => r.health !== "done");
  const monthQ = month === monthOf(today) ? null : month.slice(0, 7);
  const isCurrent = !monthQ;
  const count = (h: Row["health"]) => rows.filter((r) => r.health === h).length;

  // "Waiting on": open posts grouped by the person who has to act next, most urgent person first
  const groups = new Map<string, Row[]>();
  for (const r of open) groups.set(r.waitingOn, [...(groups.get(r.waitingOn) ?? []), r]);
  const waiting = [...groups.entries()].sort(
    ([, a], [, b]) => urgency(b) - urgency(a) || b.length - a.length,
  );

  const week = addDays(today, 7);
  const goingLive = rows
    .filter((r) => r.status !== "Live" && r.go_live_date >= today && r.go_live_date <= week)
    .sort((a, b) => a.go_live_date.localeCompare(b.go_live_date));

  return (
    <>
      <AppHeader clientName={client.name} month={month} path="/" />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="mb-6">
          <p className="text-sm text-sub">{formatWeekday(today)}</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">
            {count("late") ? `${count("late")} late, ${count("at_risk")} at risk.` : count("at_risk") ? `${count("at_risk")} at risk.` : "Everything is on track."}
          </h1>
        </div>

        {/* health counts */}
        <section aria-label="Post health" className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label="Late" value={count("late")} tone="text-late" note="past due and not approved" href={trackerHref({ month: monthQ, show: "late" })} />
          <Stat label="At risk" value={count("at_risk")} tone="text-risk" note="due within 2 days, not in review" href={trackerHref({ month: monthQ, show: "at_risk" })} />
          <Stat label="On track" value={count("on_track")} tone="text-ok" note="moving to plan" href={trackerHref({ month: monthQ, show: "open" })} />
          <Stat label="Live" value={count("done")} tone="text-live" note={`of ${rows.length} posts this month`} href={trackerHref({ month: monthQ })} />
        </section>

        <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          {/* waiting on */}
          <section aria-labelledby="waiting-h" className="rounded-2xl border border-line bg-card">
            <div className="flex items-baseline justify-between border-b border-line px-5 py-4">
              <h2 id="waiting-h" className="font-semibold">Waiting on</h2>
              <Link href={trackerHref({ month: monthQ })} className="text-sm text-sub underline-offset-4 hover:text-ink hover:underline">
                Open tracker
              </Link>
            </div>
            {rows.length === 0 ? (
              <div className="px-5 py-8 text-sm">
                <p className="text-sub">Nothing planned for this month yet.</p>
                <Link href={trackerHref({ month: monthQ })} className="mt-3 inline-block rounded-lg bg-ink px-3 py-2 font-medium text-white hover:bg-ink/85">
                  Plan the month
                </Link>
              </div>
            ) : waiting.length === 0 ? (
              <p className="px-5 py-8 text-sm text-sub">Nothing open. Every post this month is live.</p>
            ) : (
              <ul className="divide-y divide-line">
                {waiting.map(([who, items]) => (
                  <li key={who} className="px-5 py-4">
                    <div className="mb-2 flex items-center gap-2">
                      <Link
                        href={trackerHref({ month: monthQ, show: items[0].waitingOnClient ? "client" : "open", owner: items[0].waitingOnClient ? null : items[0].owner_id })}
                        className="font-medium underline-offset-4 hover:underline"
                      >
                        {who}
                      </Link>
                      {items[0].waitingOnClient ? <span className="rounded-full bg-canvas px-2 py-0.5 text-xs text-sub">client</span> : null}
                      <span className="text-sm text-sub">· {items.length} {items.length === 1 ? "post" : "posts"}</span>
                    </div>
                    <ul className="space-y-2">
                      {items.map((r) => (
                        <li key={r.id}>
                          <Link href={`${trackerHref({ month: monthQ })}#post-${r.id}`} className="group flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg px-2 py-1.5 -mx-2 hover:bg-canvas">
                            <HealthBadge health={r.health} />
                            <TypeTag type={r.type} />
                            <span className="font-medium group-hover:underline underline-offset-4">{r.title}</span>
                            <span className="text-sm text-sub">
                              {r.status} · due {relativeDay(r.due_date, today)}
                              {r.stuck >= 2 ? ` · in ${r.status} for ${r.stuck} days` : ""}
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <div className="min-w-0 space-y-6">
            {/* retainer */}
            <section aria-labelledby="retainer-h" className="rounded-2xl border border-line bg-card p-5">
              <h2 id="retainer-h" className="font-semibold">Retainer this month</h2>
              <div className="mt-4 space-y-4">
                <RetainerBar label="Reels" quota={client.reels_per_month} rows={rows.filter((r) => r.type === "reel")} />
                <RetainerBar label="Statics" quota={client.statics_per_month} rows={rows.filter((r) => r.type === "static")} />
              </div>
            </section>

            {/* going live */}
            <section aria-labelledby="live-h" className="rounded-2xl border border-line bg-card p-5">
              <h2 id="live-h" className="font-semibold">Going live in the next 7 days</h2>
              {goingLive.length === 0 ? (
                <p className="mt-3 text-sm text-sub">Nothing scheduled.</p>
              ) : (
                <ul className="mt-3 space-y-3">
                  {goingLive.map((r) => (
                    <li key={r.id} className="flex items-start gap-3">
                      <span className="w-14 shrink-0 text-sm font-semibold">{formatDay(r.go_live_date)}</span>
                      <span className="text-sm">
                        {r.title}
                        <span className="block text-sub">
                          {r.status === "Approved" ? "Approved, ready" : r.status === "Client review" ? `With ${r.waitingOn} for review` : r.status}
                          {r.health === "late" ? <span className="text-late"> · late</span> : null}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* client link */}
            <section aria-labelledby="client-h" className="rounded-2xl border border-line bg-card p-5">
              <h2 id="client-h" className="font-semibold">Client view</h2>
              <p className="mt-1 text-sm text-sub">Read-only, no login. Share it with {client.contact_name || client.name}.</p>
              <CopyLink path={`/c/${client.share_token}`} />
            </section>
          </div>
        </div>

        {isCurrent ? (
          <div className="mt-6">
            <AutomationCard />
          </div>
        ) : null}
      </main>
    </>
  );
}

function urgency(items: Row[]) {
  return items.filter((r) => r.health === "late").length * 10 + items.filter((r) => r.health === "at_risk").length;
}

function Stat({ label, value, tone, note, href }: { label: string; value: number; tone: string; note: string; href: string }) {
  return (
    <Link href={href} className="group rounded-2xl border border-line bg-card p-4 transition-colors hover:border-ink/30">
      <p className="flex items-center justify-between text-sm text-sub">
        {label}
        <span aria-hidden className="opacity-0 transition-opacity group-hover:opacity-100">→</span>
      </p>
      <p className={`mt-1 text-3xl font-semibold tabular-nums ${value ? tone : "text-ink"}`}>{value}</p>
      <p className="mt-1 text-xs text-sub">{note}</p>
    </Link>
  );
}

/* Live data streams in behind a skeleton (Cache Components: request-time reads sit inside <Suspense>). */
export default function Page(props: PageProps<"/">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Dashboard {...props} />
    </Suspense>
  );
}
