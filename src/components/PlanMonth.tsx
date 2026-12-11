"use client";

import { useState, useTransition } from "react";
import { planMonth } from "@/app/actions";

/** Fills the month's empty retainer slots with Idea posts in one click. */
export function PlanMonth({ month, open }: { month: string; open: number }) {
  const [pending, start] = useTransition();
  const [note, setNote] = useState<string | null>(null);
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-dashed border-ink/25 bg-card px-5 py-4">
      <div className="min-w-0 flex-1">
        <p className="font-medium">
          {open} retainer {open === 1 ? "slot" : "slots"} not planned yet
        </p>
        <p className="text-sm text-sub">
          {open === 1 ? "Add it as an Idea post" : "Add them as Idea posts"} with go-live dates spread across the month. Rename and reassign after.
        </p>
      </div>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const res = await planMonth(month);
            setNote(res.ok ? null : res.error);
          })
        }
        className="rounded-lg bg-ink px-4 py-2 text-sm font-medium text-white hover:bg-ink/85 disabled:opacity-60"
      >
        {pending ? "Planning…" : `Plan ${open} ${open === 1 ? "post" : "posts"}`}
      </button>
      {note ? <p role="alert" className="w-full text-sm text-late">{note}</p> : null}
    </div>
  );
}
