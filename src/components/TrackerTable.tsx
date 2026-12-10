"use client";

import { useOptimistic, useState, useTransition } from "react";
import { updatePost } from "@/app/actions";
import { HealthBadge } from "@/components/Badges";
import type { Row } from "@/lib/board";
import { relativeDay } from "@/lib/dates";
import { track } from "@/lib/track";
import { STATUSES, type PostPatch, type TeamMember } from "@/lib/types";

/*
  Editable table. Every change is saved straight away through the updatePost Server Action;
  the server re-runs the rules, so health and "waiting on" update after each save.
*/
export function TrackerTable({ title, rows, team, today }: { title: string; rows: Row[]; team: TeamMember[]; today: string }) {
  return (
    <section aria-label={title} className="rounded-2xl border border-line bg-card">
      <h2 className="border-b border-line px-5 py-3 font-semibold">{title}</h2>
      {rows.length === 0 ? (
        <p className="px-5 py-6 text-sm text-sub">No posts planned yet. Add one below.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px] table-fixed text-sm">
            <colgroup>
              <col />
              <col className="w-[128px]" />
              <col className="w-[156px]" />
              <col className="w-[156px]" />
              <col className="w-[156px]" />
              <col className="w-[112px]" />
              <col className="w-[150px]" />
            </colgroup>
            <thead className="text-left text-xs text-sub">
              <tr className="border-b border-line">
                <th className="px-4 py-2 font-medium">Post</th>
                <th className="px-2 py-2 font-medium">Owner</th>
                <th className="px-2 py-2 font-medium">Status</th>
                <th className="px-2 py-2 font-medium">Due</th>
                <th className="px-2 py-2 font-medium">Go-live</th>
                <th className="px-2 py-2 font-medium">Health</th>
                <th className="px-4 py-2 font-medium">Waiting on</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <TrackerRow key={r.id} row={r} team={team} today={today} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function TrackerRow({ row: saved, team, today }: { row: Row; team: TeamMember[]; today: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  // show the new value at once; it settles to the server's version when the save finishes
  const [row, setOptimistic] = useOptimistic(saved, (cur: Row, patch: PostPatch) => ({ ...cur, ...patch }));

  const save = (patch: PostPatch) =>
    start(async () => {
      setError(null);
      setOptimistic(patch);
      const res = await updatePost(row.id, patch);
      if (!res.ok) return setError(res.error);
      if (patch.status && patch.status !== saved.status)
        track("post_status_changed", { from: saved.status, to: patch.status, post_type: row.type });
    });

  return (
    <tr
      id={`post-${row.id}`}
      className={`scroll-mt-24 border-b border-line last:border-0 target:bg-risk-bg/60 ${pending ? "opacity-60" : ""}`}
      aria-busy={pending}
    >
      <td className="px-4 py-2 align-top">
        <input
          className="cell-input font-medium"
          defaultValue={row.title}
          aria-label="Title"
          onBlur={(e) => e.target.value.trim() !== saved.title && save({ title: e.target.value })}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        />
        {error ? <p role="alert" className="px-2 text-xs text-late">{error}</p> : null}
      </td>
      <td className="px-2 py-2 align-top">
        <select className="cell-input" value={row.owner_id} aria-label="Owner" onChange={(e) => save({ owner_id: e.target.value })}>
          {team.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </td>
      <td className="px-2 py-2 align-top">
        <select className="cell-input font-medium" value={row.status} aria-label="Status" onChange={(e) => save({ status: e.target.value as Row["status"] })}>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        {row.stuck >= 2 && row.status !== "Live" ? <p className="px-2 text-xs text-sub">for {row.stuck} days</p> : null}
      </td>
      <td className="px-2 py-2 align-top">
        <input type="date" className="cell-input tabular-nums" value={row.due_date} aria-label="Due date" onChange={(e) => e.target.value && save({ due_date: e.target.value })} />
        <p className="px-2 text-xs text-sub">{relativeDay(row.due_date, today)}</p>
      </td>
      <td className="px-2 py-2 align-top">
        <input type="date" className="cell-input tabular-nums" value={row.go_live_date} aria-label="Go-live date" onChange={(e) => e.target.value && save({ go_live_date: e.target.value })} />
      </td>
      <td className="px-2 py-3 align-top">
        <HealthBadge health={row.health} />
      </td>
      <td className="px-4 py-3 align-top">
        {row.health === "done" ? <span className="text-sub">—</span> : (
          <span>
            {row.waitingOn}
            {row.waitingOnClient ? <span className="ml-1 text-xs text-sub">(client)</span> : null}
          </span>
        )}
      </td>
    </tr>
  );
}
