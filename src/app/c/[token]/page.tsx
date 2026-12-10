import { Suspense } from "react";
import { PageSkeleton } from "@/components/PageSkeleton";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RetainerBar } from "@/components/RetainerBar";
import { TypeTag } from "@/components/Badges";
import { TrackClientView } from "@/components/TrackOnMount";
import { loadBoard } from "@/lib/board";
import { db } from "@/lib/db";
import { formatDay, formatMonth, relativeDay } from "@/lib/dates";
import { clientStatus } from "@/lib/status";

/*
  The client's read-only link. No login: the long random token in the URL is the key.
  It shows plain-language status and dates only: no owners, no internal stages, no edit controls.
*/
export const metadata: Metadata = { title: "Your content this month", robots: { index: false, follow: false } };

async function ClientView({ params }: PageProps<"/c/[token]">) {
  const { token } = await params;
  const client = await (await db()).getClientByToken(token);
  if (!client) notFound();

  const { rows, today, month } = await loadBoard(undefined, client);
  const review = rows.filter((r) => r.status === "Client review");
  const schedule = [...rows].sort((a, b) => a.go_live_date.localeCompare(b.go_live_date));

  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <TrackClientView client={client.id} />
      <p className="text-sm text-sub">RIOO · {formatMonth(month)}</p>
      <h1 className="mt-1 text-3xl font-semibold tracking-tight">{client.name}: your content this month</h1>
      <p className="mt-2 text-sub">This page updates live as we work. Bookmark it.</p>

      <section aria-labelledby="review-h" className="mt-8 rounded-2xl border border-line bg-card p-5">
        <h2 id="review-h" className="font-semibold">
          {review.length ? `Needs your review (${review.length})` : "Nothing waiting on you"}
        </h2>
        {review.length ? (
          <ul className="mt-3 space-y-2">
            {review.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-risk-bg px-3 py-2">
                <TypeTag type={r.type} />
                <span className="font-medium">{r.title}</span>
                <span className="text-sm text-risk">goes live {formatDay(r.go_live_date)} ({relativeDay(r.go_live_date, today)})</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-sub">We&apos;ll let you know when the next post is ready for you.</p>
        )}
      </section>

      <section aria-labelledby="retainer-h" className="mt-6 grid gap-5 rounded-2xl border border-line bg-card p-5 sm:grid-cols-2">
        <h2 id="retainer-h" className="sr-only">Retainer progress</h2>
        <RetainerBar label="Reels" quota={client.reels_per_month} rows={rows.filter((r) => r.type === "reel")} />
        <RetainerBar label="Statics" quota={client.statics_per_month} rows={rows.filter((r) => r.type === "static")} />
      </section>

      <section aria-labelledby="sched-h" className="mt-6 rounded-2xl border border-line bg-card">
        <h2 id="sched-h" className="border-b border-line px-5 py-3 font-semibold">Schedule</h2>
        <ul className="divide-y divide-line">
          {schedule.map((r) => (
            <li key={r.id} className="grid grid-cols-[64px_minmax(0,1fr)] items-baseline gap-x-3 px-5 py-3 sm:grid-cols-[72px_64px_minmax(0,1fr)_auto]">
              <span className="text-sm font-semibold tabular-nums">{formatDay(r.go_live_date)}</span>
              <span className="hidden sm:block">
                <TypeTag type={r.type} />
              </span>
              <span className="font-medium">
                {r.title}
                <span className="ml-2 text-xs font-normal text-sub uppercase sm:hidden">{r.type}</span>
              </span>
              <span className={`col-start-2 text-sm sm:col-start-auto sm:text-right ${r.status === "Live" ? "text-live" : r.status === "Client review" ? "text-risk" : r.status === "Approved" ? "text-ok" : "text-sub"}`}>
                {clientStatus(r.status)}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <p className="mt-8 text-center text-xs text-sub">Questions? Reply to your RIOO brand manager.</p>
    </main>
  );
}

/* Live data streams in behind a skeleton (Cache Components: request-time reads sit inside <Suspense>). */
export default function Page(props: PageProps<"/c/[token]">) {
  return (
    <Suspense fallback={<PageSkeleton bare />}>
      <ClientView {...props} />
    </Suspense>
  );
}
