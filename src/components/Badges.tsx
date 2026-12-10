import type { Health } from "@/lib/status";
import { HEALTH_LABEL } from "@/lib/status";
import type { PostType } from "@/lib/types";

const HEALTH_STYLE: Record<Health, string> = {
  late: "bg-late-bg text-late",
  at_risk: "bg-risk-bg text-risk",
  on_track: "bg-ok-bg text-ok",
  done: "bg-live-bg text-live",
};

export function HealthBadge({ health }: { health: Health }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${HEALTH_STYLE[health]}`}>
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {HEALTH_LABEL[health]}
    </span>
  );
}

export function TypeTag({ type }: { type: PostType }) {
  return (
    <span className="inline-block rounded-md border border-line px-1.5 py-0.5 text-[11px] font-semibold tracking-wide text-sub uppercase">
      {type === "reel" ? "Reel" : "Static"}
    </span>
  );
}
