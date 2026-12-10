import type { Row } from "@/lib/board";
import { isApproved } from "@/lib/status";

/** One bar per post type: live, approved, in progress, and slots not planned yet. */
export function RetainerBar({ label, quota, rows }: { label: string; quota: number; rows: Row[] }) {
  const live = rows.filter((r) => r.status === "Live").length;
  const approved = rows.filter((r) => isApproved(r) && r.status !== "Live").length;
  const progress = rows.length - live - approved;
  const missing = Math.max(0, quota - rows.length);
  const total = Math.max(quota, rows.length);
  const seg = (n: number, cls: string, key: string) =>
    n ? <span key={key} className={cls} style={{ width: `${(n / total) * 100}%` }} /> : null;

  return (
    <div>
      <div className="flex items-baseline justify-between text-sm">
        <span className="font-medium">{label}</span>
        <span className="text-sub tabular-nums">
          {live + approved} of {quota} ready
        </span>
      </div>
      <div
        className="mt-2 flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-canvas"
        role="img"
        aria-label={`${label}: ${live} live, ${approved} approved, ${progress} in progress, ${missing} not planned`}
      >
        {seg(live, "bg-live", "l")}
        {seg(approved, "bg-ok", "a")}
        {seg(progress, "bg-risk/60", "p")}
      </div>
      <p className="mt-1.5 text-xs text-sub">
        {live} live · {approved} approved · {progress} in progress{missing ? ` · ${missing} not planned` : ""}
      </p>
    </div>
  );
}
