"use client";

import { useActionState, useEffect, useRef } from "react";
import { createPost, type CreateState } from "@/app/actions";
import { addDays } from "@/lib/dates";
import { track } from "@/lib/track";
import type { TeamMember } from "@/lib/types";

/** Plan a new post for the month. New posts start at Idea. */
export function AddPost({ team, month, today }: { team: TeamMember[]; month: string; today: string }) {
  const [state, action, pending] = useActionState<CreateState, FormData>(createPost, {});
  const form = useRef<HTMLFormElement>(null);
  const lastType = useRef("reel");

  useEffect(() => {
    if (!state.ok) return;
    track("post_created", { post_type: lastType.current });
    form.current?.reset();
  }, [state]);

  const field = "mt-1 w-full rounded-lg border border-line bg-card px-3 py-2 text-sm";
  return (
    <section aria-labelledby="add-h" className="rounded-2xl border border-line bg-card p-5">
      <h2 id="add-h" className="font-semibold">Add a post</h2>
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
          <select name="type" className={field} defaultValue="reel">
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
          <input type="date" name="due_date" required defaultValue={addDays(today, 7)} className={field} />
        </label>
        <label className="text-sm">
          Go-live
          <input type="date" name="go_live_date" required defaultValue={addDays(today, 10)} className={field} />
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
