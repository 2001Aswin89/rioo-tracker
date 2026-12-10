import { Suspense } from "react";
import { PageSkeleton } from "@/components/PageSkeleton";
import { AppHeader } from "@/components/AppHeader";
import { TrackReminder } from "@/components/TrackOnMount";
import { AddPost } from "@/components/AddPost";
import { TrackerTable } from "@/components/TrackerTable";
import { loadBoard } from "@/lib/board";

export const metadata = { title: "Tracker" };

async function TrackerPage({ searchParams }: PageProps<"/tracker">) {
  const { month: m, ref } = await searchParams;
  const { client, team, rows, today, month } = await loadBoard(typeof m === "string" ? m : undefined);
  const byType = (t: "reel" | "static") => rows.filter((r) => r.type === t);

  return (
    <>
      <AppHeader clientName={client.name} month={month} path="/tracker" />
      <TrackReminder kind={typeof ref === "string" ? ref : undefined} />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Tracker</h1>
            <p className="mt-1 text-sm text-sub">
              Changes save as you make them. Due date = must be approved by; go-live = published on.
            </p>
          </div>
        </div>

        <div className="space-y-8">
          <TrackerTable title={`Reels · ${byType("reel").length} of ${client.reels_per_month}`} rows={byType("reel")} team={team} today={today} />
          <TrackerTable title={`Statics · ${byType("static").length} of ${client.statics_per_month}`} rows={byType("static")} team={team} today={today} />
          <AddPost team={team} month={month} today={today} />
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
