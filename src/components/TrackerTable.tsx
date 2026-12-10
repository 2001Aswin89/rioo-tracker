"use client";

import { useState } from "react";
import { HealthBadge } from "@/components/Badges";
import { PostDetails } from "@/components/PostDetails";
import { usePostEditor } from "@/components/usePostEditor";
import type { Row } from "@/lib/board";
import { relativeDay } from "@/lib/dates";
import { STATUSES, type TeamMember } from "@/lib/types";

/*
  Editable list of one post type. Every change saves straight away through the updatePost
  Server Action; the server re-runs the rules, so health and "waiting on" update after each save.
  Desktop: a table. Phones: one card per post, so nothing hides off-screen.
*/
export function TrackerTable({ title, rows, team, today, empty }: { title: string; rows: Row[]; team: TeamMember[]; today: string; empty: string }) {
  return (
    <section aria-label={title} className="rounded-2xl border border-line bg-card">
      <h2 className="border-b border-line px-5 py-3 font-semibold">{title}</h2>
      {rows.length === 0 ? (
        <p className="px-5 py-6 text-sm text-sub">{empty}</p>
      ) : (
        <>
          <div className="hidden md:block">
            <table className="w-full table-fixed text-sm">
              <colgroup>
                <col />
                <col className="w-[120px]" />
                <col className="w-[150px]" />
                <col className="w-[150px]" />
                <col className="w-[150px]" />
                <col className="w-[104px]" />
                <col className="w-[136px]" />
              </colgroup>
              <thead className="text-left text-xs text-sub">
                <tr className="border-b border-line">
                  <th className="px-4 py-2 font-medium">Post</th>
                  <th className="px-2 py-2 font-medium">Owner</th>
                  <th className="px-2 py-2 font-medium">Status</th>
                  <th className="px-2 py-2 font-medium">Due (approved by)</th>
                  <th className="px-2 py-2 font-medium">Go-live</th>
                  <th className="px-2 py-2 font-medium">Health</th>
                  <th className="px-4 py-2 font-medium">Waiting on</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <TrackerRow key={r.id} saved={r} team={team} today={today} />
                ))}
              </tbody>
            </table>
          </div>
          <ul className="divide-y divide-line md:hidden">
            {rows.map((r) => (
              <TrackerCard key={r.id} saved={r} team={team} today={today} />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

type ItemProps = { saved: Row; team: TeamMember[]; today: string };

function TitleInput({ row, save }: { row: Row; save: (p: { title: string }) => void }) {
  return (
    <input
      key={row.title}
      className="cell-input font-medium"
      defaultValue={row.title}
      aria-label="Title"
      maxLength={120}
      onBlur={(e) => e.target.value.trim() !== row.title && save({ title: e.target.value })}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
    />
  );
}

function OwnerSelect({ row, team, save }: { row: Row; team: TeamMember[]; save: (p: { owner_id: string }) => void }) {
  return (
    <select className="cell-input" value={row.owner_id} aria-label="Owner" onChange={(e) => save({ owner_id: e.target.value })}>
      {team.map((t) => (
        <option key={t.id} value={t.id}>
          {t.name}
        </option>
      ))}
    </select>
  );
}

function StatusSelect({ row, save }: { row: Row; save: (p: { status: Row["status"] }) => void }) {
  return (
    <select className="cell-input font-medium" value={row.status} aria-label="Status" onChange={(e) => save({ status: e.target.value as Row["status"] })}>
      {STATUSES.map((s) => (
        <option key={s} value={s}>
          {s}
        </option>
      ))}
    </select>
  );
}

function DateInput({ value, label, onSave }: { value: string; label: string; onSave: (v: string) => void }) {
  return <input type="date" className="cell-input tabular-nums" value={value} aria-label={label} onChange={(e) => e.target.value && onSave(e.target.value)} />;
}

function Feedback({ error, justSaved, pending }: { error: string | null; justSaved: boolean; pending: boolean }) {
  if (error)
    return (
      <p role="alert" className="px-2 text-xs text-late">
        {error}
      </p>
    );
  return (
    <p aria-live="polite" className={`px-2 text-xs transition-opacity ${justSaved || pending ? "opacity-100" : "opacity-0"} ${pending ? "text-sub" : "text-ok"}`}>
      {pending ? "Saving…" : justSaved ? "Saved ✓" : " "}
    </p>
  );
}

function WaitingOn({ row }: { row: Row }) {
  if (row.health === "done") return <span className="text-sub">—</span>;
  return (
    <span>
      {row.waitingOn}
      {row.waitingOnClient ? <span className="ml-1 text-xs text-sub">(client)</span> : null}
    </span>
  );
}

function DetailsButton({ row, onOpen }: { row: Row; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className="rounded-md px-2 py-0.5 text-xs text-sub underline-offset-4 hover:bg-canvas hover:text-ink hover:underline" aria-label={`Details for ${row.title}`}>
      {row.brief ? "Brief & history" : "Add brief · history"}
    </button>
  );
}

function TrackerRow({ saved, team, today }: ItemProps) {
  const { row, save, pending, error, justSaved } = usePostEditor(saved);
  const [open, setOpen] = useState(false);

  return (
    <tr id={`post-${row.id}`} className="scroll-mt-24 border-b border-line last:border-0 target:bg-risk-bg/60" aria-busy={pending}>
      <td className="px-4 py-2 align-top">
        <TitleInput row={row} save={save} />
        {row.brief ? <p className="truncate px-2 text-xs text-sub" title={row.brief}>{row.brief}</p> : null}
        <div className="flex items-center justify-between">
          <DetailsButton row={row} onOpen={() => setOpen(true)} />
          <Feedback error={error} justSaved={justSaved} pending={pending} />
        </div>
        {open ? <PostDetails row={row} save={save} onClose={() => setOpen(false)} /> : null}
      </td>
      <td className="px-2 py-2 align-top">
        <OwnerSelect row={row} team={team} save={save} />
      </td>
      <td className="px-2 py-2 align-top">
        <StatusSelect row={row} save={save} />
        {row.stuck >= 2 && row.status !== "Live" ? <p className="px-2 text-xs text-sub">for {row.stuck} days</p> : null}
      </td>
      <td className="px-2 py-2 align-top">
        <DateInput value={row.due_date} label="Due date" onSave={(v) => save({ due_date: v })} />
        <p className="px-2 text-xs text-sub">{relativeDay(row.due_date, today)}</p>
      </td>
      <td className="px-2 py-2 align-top">
        <DateInput value={row.go_live_date} label="Go-live date" onSave={(v) => save({ go_live_date: v })} />
        <p className="px-2 text-xs text-sub">{relativeDay(row.go_live_date, today)}</p>
      </td>
      <td className="px-2 py-3 align-top">
        <HealthBadge health={row.health} />
      </td>
      <td className="px-4 py-3 align-top">
        <WaitingOn row={row} />
      </td>
    </tr>
  );
}

function TrackerCard({ saved, team, today }: ItemProps) {
  const { row, save, pending, error, justSaved } = usePostEditor(saved);
  const [open, setOpen] = useState(false);
  const label = "mb-0.5 block px-2 text-[11px] font-medium tracking-wide text-sub uppercase";

  return (
    <li id={`post-${row.id}`} className="scroll-mt-24 px-3 py-4 target:bg-risk-bg/60" aria-busy={pending}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <TitleInput row={row} save={save} />
        </div>
        <span className="pt-1.5">
          <HealthBadge health={row.health} />
        </span>
      </div>
      {row.brief ? <p className="line-clamp-2 px-2 text-xs text-sub">{row.brief}</p> : null}

      <div className="mt-2 grid grid-cols-2 gap-x-2 gap-y-2">
        <div>
          <span className={label}>Status</span>
          <StatusSelect row={row} save={save} />
          {row.stuck >= 2 && row.status !== "Live" ? <p className="px-2 text-xs text-sub">for {row.stuck} days</p> : null}
        </div>
        <div>
          <span className={label}>Owner</span>
          <OwnerSelect row={row} team={team} save={save} />
        </div>
        <div>
          <span className={label}>Due</span>
          <DateInput value={row.due_date} label="Due date" onSave={(v) => save({ due_date: v })} />
          <p className="px-2 text-xs text-sub">{relativeDay(row.due_date, today)}</p>
        </div>
        <div>
          <span className={label}>Go-live</span>
          <DateInput value={row.go_live_date} label="Go-live date" onSave={(v) => save({ go_live_date: v })} />
          <p className="px-2 text-xs text-sub">{relativeDay(row.go_live_date, today)}</p>
        </div>
      </div>

      <div className="mt-2 flex items-center justify-between gap-2 px-2 text-sm">
        <span className="text-sub">
          Waiting on <span className="text-ink"><WaitingOn row={row} /></span>
        </span>
        <DetailsButton row={row} onOpen={() => setOpen(true)} />
      </div>
      <Feedback error={error} justSaved={justSaved} pending={pending} />
      {open ? <PostDetails row={row} save={save} onClose={() => setOpen(false)} /> : null}
    </li>
  );
}
