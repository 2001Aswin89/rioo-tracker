"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { createPost, type CreateState } from "@/app/actions";
import { addDays } from "@/lib/dates";
import { track } from "@/lib/track";
import type { TeamMember } from "@/lib/types";

/** Plan a new post for the month. New posts start at Idea. */
type Counts = { reel: number; static: number };

export function AddPost({ team, month, today, planned, quota }: { team: TeamMember[]; month: string; today: string; planned: Counts; quota: Counts }) {
  const [state, action, pending] = useActionState<CreateState, FormData>(createPost, {});
  const form = useRef<HTMLFormElement>(null);
  const lastType = useRef("reel");
  const [type, setType] = useState<keyof Counts>(planned.reel < quota.reel || planned.static >= quota.static ? "reel" : "static");
  const next = planned[type] + 1;
  const over = next > quota[type];
  // default dates inside the month being viewed, never in the past
  const monthStart = month > today ? month : today;

  useEffect(() => {
    if (!state.ok) return;
    track("post_created", { post_type: lastType.current });
    form.current?.reset();
  }, [state]);

  const label = type === "reel" ? "reel" : "static";

  const field = "mt-1 w-full rounded-lg border border-line bg-card px-3 py-2 text-sm";
  return (
    <section aria-labelledby="add-h" className="rounded-2xl border border-line bg-card p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="add-h" className="font-semibold">Add a post</h2>
        <p className={`text-sm ${over ? "text-risk" : "text-sub"}`}>
          {over ? `Heads up: this would be ${label} ${next} of ${quota[type]}, over the retainer.` : `This will be ${label} ${next} of ${quota[type]}.`}
        </p>
      </div>
      <form
        ref={form}
        action={action}
        onSubmit={(e) => (lastType.current = String(new FormData(e.currentTarget).get("type")))}
        className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_1fr_auto] lg:items-end"
      >
        <input type="hidden" name="month" value={month} />
        <label className="text-sm">
          Title
          <input name="title" required maxLength={120} placeholder="e.g. Festive menu reveal" className={field} />
        </label>
        <label className="text-sm">
          Type
          <select name="type" className={field} value={type} onChange={(e) => setType(e.target.value as keyof Counts)}>
            <option value="reel">Reel</option>
            <option value="static">Static</option>
          </select>
        </label>
        <label className="text-sm">
          Owner
          <select name="owner_id" className={field} defaultValue={team[0]?.id}>
            {team.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} · {t.role}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          Due
          <input type="date" name="due_date" required defaultValue={addDays(monthStart, 7)} className={field} />
        </label>
        <label className="text-sm">
          Go-live
          <input type="date" name="go_live_date" required defaultValue={addDays(monthStart, 10)} className={field} />
        </label>
        <button disabled={pending} className="h-[38px] rounded-lg bg-ink px-4 text-sm font-medium text-white hover:bg-ink/85 disabled:opacity-60">
          {pending ? "Adding…" : "Add post"}
        </button>
      </form>
      <p role="status" className="mt-2 min-h-5 text-sm">
        {state.error ? <span className="text-late">{state.error}</span> : state.ok ? <span className="text-ok">Added. It starts at Idea.</span> : null}
      </p>
    </section>
  );
}
