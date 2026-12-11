"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { deletePost, getPostHistory } from "@/app/actions";
import { HealthBadge, TypeTag } from "@/components/Badges";
import type { Row } from "@/lib/board";
import type { PostEvent, PostPatch } from "@/lib/types";

/*
  The details panel for one post: the brief (what the post is about), its status history
  and delete. A side panel on desktop, a bottom sheet on phones. Built on <dialog>, so focus,
  Escape and the backdrop behave natively.
*/
export function PostDetails({ row, save, onClose }: { row: Row; save: (p: PostPatch) => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [events, setEvents] = useState<PostEvent[] | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [deleting, startDelete] = useTransition();
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    const d = ref.current;
    d?.showModal();
    return () => d?.close();
  }, []);

  // reload the history whenever the status changes while the panel is open
  useEffect(() => {
    let live = true;
    getPostHistory(row.id).then((res) => {
      if (!live) return;
      if (res.ok) setEvents(res.events);
      else setHistoryError(res.error);
    });
    return () => {
      live = false;
    };
  }, [row.id, row.status]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && ref.current?.close()}
      aria-labelledby={`details-${row.id}`}
      className="details-panel m-0 max-h-[90svh] w-full max-w-none overflow-y-auto rounded-t-2xl bg-card p-0 text-ink shadow-xl backdrop:bg-ink/30 sm:ml-auto sm:h-svh sm:max-h-none sm:w-[440px] sm:rounded-none sm:rounded-l-2xl"
    >
      <div className="sticky top-0 flex items-start justify-between gap-3 border-b border-line bg-card px-5 py-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <TypeTag type={row.type} />
            <HealthBadge health={row.health} />
          </div>
          <h2 id={`details-${row.id}`} className="mt-2 text-lg font-semibold leading-snug">{row.title}</h2>
          <p className="mt-0.5 text-sm text-sub">
            {row.status} · owner {row.ownerName}
          </p>
        </div>
        <button type="button" onClick={() => ref.current?.close()} className="rounded-md px-2 py-1 text-sub hover:bg-canvas hover:text-ink" aria-label="Close">
          ✕
        </button>
      </div>

      <div className="space-y-6 px-5 py-5">
        <label className="block">
          <span className="text-sm font-medium">Brief</span>
          <span className="block text-xs text-sub">What the post is, the key message, anything the team needs. Saves when you click away.</span>
          <textarea
            defaultValue={row.brief}
            rows={5}
            maxLength={2000}
            placeholder="e.g. 20s reel on the new filter-coffee float. Hook in the first 2 seconds…"
            onBlur={(e) => e.target.value.trim() !== row.brief && save({ brief: e.target.value })}
            className="mt-2 w-full rounded-lg border border-line px-3 py-2 text-sm leading-relaxed"
          />
        </label>

        <section aria-labelledby={`hist-${row.id}`}>
          <h3 id={`hist-${row.id}`} className="text-sm font-medium">History</h3>
          {historyError ? (
            <p className="mt-2 text-sm text-late">{historyError}</p>
          ) : events === null ? (
            <p className="mt-2 text-sm text-sub">Loading…</p>
          ) : events.length === 0 ? (
            <p className="mt-2 text-sm text-sub">No changes recorded yet.</p>
          ) : (
            <ol className="mt-3 space-y-3 border-l border-line pl-4">
              {events.map((e, i) => (
                <li key={`${e.changed_at}-${i}`} className="relative text-sm">
                  <span aria-hidden className={`absolute top-1.5 -left-[21px] size-2 rounded-full ${i === 0 ? "bg-ink" : "bg-line"}`} />
                  <span className="font-medium">{e.from_status ? `${e.from_status} → ${e.to_status}` : `Created at ${e.to_status}`}</span>
                  {e.from_status === "Client review" && e.to_status !== "Approved" ? <span className="ml-1.5 text-risk">changes requested</span> : null}
                  <span className="block text-xs text-sub">{when(e.changed_at)}</span>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="border-t border-line pt-5">
          {confirming ? (
            <div className="rounded-xl bg-late-bg p-4">
              <p className="text-sm font-medium text-late">Delete “{row.title}”? This removes it and its history.</p>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() =>
                    startDelete(async () => {
                      const res = await deletePost(row.id);
                      if (res.ok) ref.current?.close();
                      else setDeleteError(res.error);
                    })
                  }
                  className="rounded-lg bg-late px-3 py-2 text-sm font-medium text-white disabled:opacity-60"
                >
                  {deleting ? "Deleting…" : "Yes, delete"}
                </button>
                <button type="button" onClick={() => setConfirming(false)} className="rounded-lg px-3 py-2 text-sm text-sub hover:bg-card">
                  Keep it
                </button>
              </div>
              {deleteError ? <p className="mt-2 text-sm text-late">{deleteError}</p> : null}
            </div>
          ) : (
            <button type="button" onClick={() => setConfirming(true)} className="text-sm text-late underline-offset-4 hover:underline">
              Delete post
            </button>
          )}
        </section>
      </div>
    </dialog>
  );
}

function when(iso: string) {
  return new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
}
