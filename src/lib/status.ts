import { daysBetween } from "./dates";
import { STATUSES, type Client, type Post, type Status, type TeamMember } from "./types";

/*
  THE RULES (one place, so the dashboard, the client view and the reminders always agree)

  due_date      = the day a post must be Approved.   go_live_date = the day it is published.
  Late          = past due_date and not Approved/Live, or past go_live_date and not Live.
  At risk       = not late, due within AT_RISK_DAYS, and not yet in Client review.
  On track      = everything else.
  Waiting on    = the client while in Client review, otherwise the post's owner.
*/
export const AT_RISK_DAYS = 2; // a setting to tune with the team
export const CLIENT_REVIEW_NUDGE_DAYS = 2; // reminder when a post waits on the client this long

export type Health = "late" | "at_risk" | "on_track" | "done";

export const stageIndex = (s: Status) => STATUSES.indexOf(s);
export const isDone = (p: Pick<Post, "status">) => p.status === "Live";
export const isApproved = (p: Pick<Post, "status">) => stageIndex(p.status) >= stageIndex("Approved");

export function health(p: Post, today: string): Health {
  if (isDone(p)) return "done";
  const pastDue = daysBetween(p.due_date, today) > 0 && !isApproved(p);
  const pastLive = daysBetween(p.go_live_date, today) > 0;
  if (pastDue || pastLive) return "late";
  const daysLeft = daysBetween(today, p.due_date);
  if (!isApproved(p) && daysLeft <= AT_RISK_DAYS && stageIndex(p.status) < stageIndex("Client review")) return "at_risk";
  return "on_track";
}

export const HEALTH_LABEL: Record<Health, string> = {
  late: "Late",
  at_risk: "At risk",
  on_track: "On track",
  done: "Live",
};

export type WaitingOn = { kind: "client"; name: string } | { kind: "team"; member: TeamMember | undefined };

export function waitingOn(p: Post, client: Client, team: TeamMember[]): WaitingOn {
  if (p.status === "Client review") return { kind: "client", name: client.contact_name || client.name };
  return { kind: "team", member: team.find((t) => t.id === p.owner_id) };
}

export function waitingOnName(w: WaitingOn): string {
  return w.kind === "client" ? w.name : (w.member?.name ?? "Unassigned");
}

/** Whole days since the status last changed. */
export function stuckDays(p: Post, today: string): number {
  return Math.max(0, daysBetween(p.status_changed_at.slice(0, 10), today));
}

/** What the client sees instead of internal stage names. */
export function clientStatus(s: Status): string {
  if (s === "Client review") return "Ready for your review";
  if (s === "Approved") return "Approved, scheduled";
  if (s === "Live") return "Live";
  return "In production";
}

const ORDER: Record<Health, number> = { late: 0, at_risk: 1, on_track: 2, done: 3 };
export function byUrgency(today: string) {
  return (a: Post, b: Post) =>
    ORDER[health(a, today)] - ORDER[health(b, today)] || a.due_date.localeCompare(b.due_date) || a.id - b.id;
}
