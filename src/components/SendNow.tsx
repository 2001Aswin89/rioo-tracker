"use client";

import { useState, useTransition } from "react";
import { sendMorningCheck } from "@/app/actions";

/** "Send to Slack now": runs the same morning check the cron runs, without waiting for 9:00. */
export function SendNow({ blocked }: { blocked?: string }) {
  const [pending, start] = useTransition();
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        disabled={pending || Boolean(blocked)}
        onClick={() =>
          start(async () => {
            const res = await sendMorningCheck();
            setNote(res.ok ? { ok: true, text: res.note } : { ok: false, text: res.error });
          })
        }
        className="rounded-lg bg-ink px-3 py-2 text-sm font-medium text-white hover:bg-ink/85 disabled:opacity-50"
      >
        {pending ? "Sending…" : "Send to Slack now"}
      </button>
      <p role="status" className={`text-sm ${note ? (note.ok ? "text-ok" : "text-late") : "text-sub"}`}>
        {note?.text ?? blocked ?? "Sends only what hasn't been sent today."}
      </p>
    </div>
  );
}
