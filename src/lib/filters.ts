import type { Row } from "./board";

/*
  Tracker filters, kept in the URL (?show=late&owner=sana) so a filtered view can be linked,
  bookmarked or opened from the dashboard and from Slack.
*/
export const SHOWS = [
  { id: "all", label: "All" },
  { id: "open", label: "Not live" },
  { id: "late", label: "Late" },
  { id: "at_risk", label: "At risk" },
  { id: "client", label: "Waiting on client" },
] as const;
export type Show = (typeof SHOWS)[number]["id"];

export function parseShow(v: unknown): Show {
  return SHOWS.some((s) => s.id === v) ? (v as Show) : "all";
}

export function matches(r: Row, show: Show, owner: string | null): boolean {
  if (owner && r.owner_id !== owner) return false;
  if (show === "open") return r.health !== "done";
  if (show === "late") return r.health === "late";
  if (show === "at_risk") return r.health === "at_risk";
  if (show === "client") return r.waitingOnClient;
  return true;
}

/** Builds a /tracker URL, dropping defaults so links stay short. */
export function trackerHref(q: { month?: string | null; show?: Show; owner?: string | null }) {
  const p = new URLSearchParams();
  if (q.month) p.set("month", q.month);
  if (q.show && q.show !== "all") p.set("show", q.show);
  if (q.owner) p.set("owner", q.owner);
  const s = p.toString();
  return s ? `/tracker?${s}` : "/tracker";
}
