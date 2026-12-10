import "server-only";
import { db } from "./db";
import { daysBetween, formatDay, formatWeekday, relativeDay, todayISO, addDays } from "./dates";
import { CLIENT_REVIEW_NUDGE_DAYS, health, isApproved, stuckDays, waitingOn, waitingOnName } from "./status";
import { context, divider, esc, header, section, type SlackMessage } from "./slack";
import type { Client, Post, ReminderKind, TeamMember } from "./types";

/*
  AUTOMATIONS (run by Vercel Cron, see vercel.json)

  Daily 9:00 IST  -> buildDailyReminders(): one Slack message listing
     - late posts (past due, not approved)                       -> @owner
     - posts due within a day and not approved                    -> @owner
     - posts waiting on the client for 2+ days                    -> brand manager follows up
     Each post + reason is sent at most once a day (reminders_sent).

  Monday 9:00 IST -> buildWeeklyReport(): late and at-risk posts grouped by who they wait on,
     plus retainer progress, for the brand manager.

  Neither ever changes a post. They tell the right person; people decide.
*/

const KIND_TITLE: Record<ReminderKind, string> = {
  late: ":red_circle: *Late*: past due and not approved yet",
  due_soon: ":large_orange_circle: *Due within a day*: needs approval by the due date",
  client_review: `:hourglass_flowing_sand: *Waiting on the client for ${CLIENT_REVIEW_NUDGE_DAYS}+ days*: worth a nudge`,
};

function appUrl(origin: string) {
  return (process.env.APP_URL || origin).replace(/\/$/, "");
}

function who(p: Post, team: TeamMember[]) {
  const m = team.find((t) => t.id === p.owner_id);
  if (!m) return "Unassigned";
  return m.slack_user_id ? `<@${m.slack_user_id}>` : esc(m.name);
}

function line(p: Post, today: string, client: Client, team: TeamMember[], base: string, ref: string) {
  const type = p.type === "reel" ? "Reel" : "Static";
  const w = waitingOnName(waitingOn(p, client, team));
  return (
    `• <${base}/tracker?ref=${ref}#post-${p.id}|${esc(p.title)}> (${type}) · ${p.status}, due ${relativeDay(p.due_date, today)}` +
    ` · owner ${who(p, team)}${p.status === "Client review" ? ` · waiting on ${esc(w)} for ${stuckDays(p, today)} days` : ""}`
  );
}

export type DigestResult = { message: SlackMessage | null; marks: { post_id: number; kind: ReminderKind; sent_on: string }[]; counts: Record<ReminderKind, number> };

export async function buildDailyReminders(origin: string, opts: { force?: boolean } = {}): Promise<DigestResult> {
  const store = await db();
  const today = todayISO();
  const client = await store.getClient();
  const [team, posts, sent] = await Promise.all([store.listTeam(), store.listPosts(client.id), store.remindersSentOn(today)]);
  const already = new Set(sent.map((s) => `${s.post_id}:${s.kind}`));
  const base = appUrl(origin);

  const buckets: Record<ReminderKind, Post[]> = { late: [], due_soon: [], client_review: [] };
  for (const p of posts) {
    if (p.status === "Live") continue;
    const h = health(p, today);
    let kind: ReminderKind | null = null;
    if (h === "late") kind = "late";
    else if (!isApproved(p) && daysBetween(today, p.due_date) <= 1) kind = "due_soon";
    if (kind && (opts.force || !already.has(`${p.id}:${kind}`))) buckets[kind].push(p);
    // a late post already says who it waits on, so it isn't listed twice
    if (kind !== "late" && p.status === "Client review" && stuckDays(p, today) >= CLIENT_REVIEW_NUDGE_DAYS && (opts.force || !already.has(`${p.id}:client_review`)))
      buckets.client_review.push(p);
  }

  const counts = { late: buckets.late.length, due_soon: buckets.due_soon.length, client_review: buckets.client_review.length };
  const total = counts.late + counts.due_soon + counts.client_review;
  if (!total) return { message: null, marks: [], counts };

  const blocks: unknown[] = [header(`Morning check · ${client.name}`), context(formatWeekday(today))];
  for (const kind of ["late", "due_soon", "client_review"] as const) {
    if (!buckets[kind].length) continue;
    blocks.push(section(`${KIND_TITLE[kind]}\n${buckets[kind].map((p) => line(p, today, client, team, base, kind)).join("\n")}`));
  }
  blocks.push(divider, context(`<${base}/|Open the dashboard> · Reminders only nudge; nothing is changed automatically.`));

  return {
    message: { text: `${client.name}: ${counts.late} late, ${counts.due_soon} due within a day, ${counts.client_review} waiting on the client`, blocks },
    marks: (Object.keys(buckets) as ReminderKind[]).flatMap((kind) => buckets[kind].map((p) => ({ post_id: p.id, kind, sent_on: today }))),
    counts,
  };
}

export async function buildWeeklyReport(origin: string): Promise<SlackMessage> {
  const store = await db();
  const today = todayISO();
  const client = await store.getClient();
  const [team, posts] = await Promise.all([store.listTeam(), store.listPosts(client.id)]);
  const base = appUrl(origin);

  const open = posts.filter((p) => p.status !== "Live");
  const flagged = open.filter((p) => ["late", "at_risk"].includes(health(p, today)));
  const groups = new Map<string, Post[]>();
  for (const p of flagged) {
    const name = waitingOnName(waitingOn(p, client, team));
    groups.set(name, [...(groups.get(name) ?? []), p]);
  }
  const weekAgo = addDays(today, -7);
  const wentLive = posts.filter((p) => p.status === "Live" && p.go_live_date > weekAgo && p.go_live_date <= today);
  const monthPosts = posts.filter((p) => p.month === `${today.slice(0, 7)}-01`);
  const ready = (t: Post["type"]) => monthPosts.filter((p) => p.type === t && isApproved(p)).length;

  const blocks: unknown[] = [
    header(`Weekly delay report · ${client.name}`),
    context(`Week of ${formatDay(today)} · ${flagged.length} need attention · ${wentLive.length} went live last week`),
  ];
  if (!flagged.length) blocks.push(section(":white_check_mark: Nothing late or at risk. Good week."));
  for (const [name, list] of [...groups.entries()].sort((a, b) => b[1].length - a[1].length)) {
    blocks.push(
      section(
        `*Waiting on ${esc(name)}* (${list.length})\n` +
          list
            .map((p) => `• ${health(p, today) === "late" ? ":red_circle:" : ":large_orange_circle:"} <${base}/tracker?ref=weekly_report#post-${p.id}|${esc(p.title)}> · ${p.status}, due ${relativeDay(p.due_date, today)}`)
            .join("\n"),
      ),
    );
  }
  blocks.push(
    divider,
    section(`*Retainer this month*: reels ${ready("reel")}/${client.reels_per_month} ready · statics ${ready("static")}/${client.statics_per_month} ready`),
    context(`<${base}/|Open the dashboard>`),
  );
  return { text: `Weekly delay report for ${client.name}: ${flagged.length} posts need attention`, blocks };
}
