import { Suspense } from "react";
import Link from "next/link";
import { PageSkeleton } from "@/components/PageSkeleton";
import { AppHeader } from "@/components/AppHeader";
import { TrackReminder } from "@/components/TrackOnMount";
import { AddPost } from "@/components/AddPost";
import { FilterBar } from "@/components/FilterBar";
import { PlanMonth } from "@/components/PlanMonth";
import { TrackerTable } from "@/components/TrackerTable";
import { loadBoard } from "@/lib/board";
import { monthOf } from "@/lib/dates";
import { matches, parseShow, trackerHref } from "@/lib/filters";

export const metadata = { title: "Tracker" };

async function TrackerPage({ searchParams }: PageProps<"/tracker">) {
  const { month: m, ref, show: s, owner: o } = await searchParams;
  const { client, team, rows, today, month } = await loadBoard(typeof m === "string" ? m : undefined);
  const show = parseShow(s);
  const owner = typeof o === "string" && team.some((t) => t.id === o) ? o : null;
  const monthQ = month === monthOf(today) ? null : month.slice(0, 7);
  const filtered = show !== "all" || Boolean(owner);

  const shown = rows.filter((r) => matches(r, show, owner));
  const all = (t: "reel" | "static") => rows.filter((r) => r.type === t);
  const visible = (t: "reel" | "static") => shown.filter((r) => r.type === t);
  const openSlots = Math.max(0, client.reels_per_month - all("reel").length) + Math.max(0, client.statics_per_month - all("static").length);
  const canPlan = month >= monthOf(today) && openSlots > 0;

  const heading = (t: "reel" | "static", label: string, quota: number) =>
    filtered ? `${label} · ${visible(t).length} shown of ${all(t).length}` : `${label} · ${all(t).length} of ${quota} planned`;
  const empty = filtered ? "No posts match this filter." : "No posts planned yet.";

  return (
    <>
      <AppHeader clientName={client.name} month={month} path="/tracker" />
      <TrackReminder kind={typeof ref === "string" ? ref : undefined} />
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <div className="mb-5">
          <h1 className="text-2xl font-semibold tracking-tight">Tracker</h1>
          <p className="mt-1 text-sm text-sub">Changes save as you make them. Due = must be approved by. Go-live = published on.</p>
        </div>

        <FilterBar rows={rows} team={team} show={show} owner={owner} month={monthQ} />
        {filtered ? (
          <p className="mt-2 text-sm text-sub">
            Showing {shown.length} of {rows.length}.{" "}
            <Link href={trackerHref({ month: monthQ })} className="text-ink underline underline-offset-4">
              Clear filters
            </Link>
          </p>
        ) : null}

        <div className="mt-6 space-y-6">
          {canPlan && !filtered ? <PlanMonth month={month} open={openSlots} /> : null}
          <TrackerTable title={heading("reel", "Reels", client.reels_per_month)} rows={visible("reel")} team={team} today={today} empty={empty} />
          <TrackerTable title={heading("static", "Statics", client.statics_per_month)} rows={visible("static")} team={team} today={today} empty={empty} />
          <AddPost
            team={team}
            month={month}
            today={today}
            planned={{ reel: all("reel").length, static: all("static").length }}
            quota={{ reel: client.reels_per_month, static: client.statics_per_month }}
          />
        </div>
      </main>
    </>
  );
}

/* Live data streams in behind a skeleton (Cache Components: request-time reads sit inside <Suspense>). */
export default function Page(props: PageProps<"/tracker">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TrackerPage {...props} />
    </Suspense>
  );
}
