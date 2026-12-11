"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { addDays, daysBetween, isISODate, monthOf, shiftMonth, todayISO } from "@/lib/dates";
import { buildDailyReminders } from "@/lib/reminders";
import { sendSlack } from "@/lib/slack";
import { SESSION_COOKIE, expectedSession, isTeamSession } from "@/lib/session";
import { POST_TYPES, STATUSES, type PostEvent, type PostPatch, type PostType, type Status } from "@/lib/types";

// ---------------------------------------------------------------- auth
export type LoginState = { error?: string };

export async function login(_: LoginState, form: FormData): Promise<LoginState> {
  const expected = await expectedSession();
  const pass = String(form.get("passcode") ?? "");
  if (expected === null) redirect("/");
  const candidate = await crypto.subtle
    .digest("SHA-256", new TextEncoder().encode(`rioo-tracker:${pass}`))
    .then((b) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, "0")).join(""));
  if (candidate !== expected) return { error: "That passcode didn't match." };

  (await cookies()).set(SESSION_COOKIE, expected, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  const next = String(form.get("next") ?? "/");
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/");
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}

async function requireTeam() {
  if (!(await isTeamSession((await cookies()).get(SESSION_COOKIE)?.value))) throw new Error("Not signed in");
}

// ---------------------------------------------------------------- posts
export type ActionResult = { ok: true } | { ok: false; error: string };

function refreshAll() {
  revalidatePath("/", "layout"); // dashboard, tracker and the client view all read the same rows
}

export async function updatePost(id: number, patch: PostPatch): Promise<ActionResult> {
  try {
    await requireTeam();
    const store = await db();
    const team = await store.listTeam();
    const clean: PostPatch = {};

    if (patch.status !== undefined) {
      if (!STATUSES.includes(patch.status as Status)) return { ok: false, error: "Unknown status" };
      clean.status = patch.status;
    }
    if (patch.owner_id !== undefined) {
      if (!team.some((t) => t.id === patch.owner_id)) return { ok: false, error: "Unknown owner" };
      clean.owner_id = patch.owner_id;
    }
    if (patch.type !== undefined) {
      if (!POST_TYPES.includes(patch.type as PostType)) return { ok: false, error: "Unknown type" };
      clean.type = patch.type;
    }
    for (const k of ["due_date", "go_live_date"] as const) {
      if (patch[k] !== undefined) {
        if (!isISODate(patch[k])) return { ok: false, error: "Pick a valid date" };
        clean[k] = patch[k];
      }
    }
    if (patch.brief !== undefined) {
      const b = patch.brief.trim();
      if (b.length > 2000) return { ok: false, error: "Keep the brief under 2,000 characters" };
      clean.brief = b;
    }
    if (patch.title !== undefined) {
      const t = patch.title.trim();
      if (!t || t.length > 120) return { ok: false, error: "Title must be 1–120 characters" };
      clean.title = t;
    }

    const before = await store.getPost(id);
    if (!before) return { ok: false, error: "Post not found" };
    const merged = { ...before, ...clean };
    if (merged.go_live_date < merged.due_date) return { ok: false, error: "Go-live can't be before the due date" };

    await store.updatePost(id, clean);
    if (clean.status && clean.status !== before.status) await store.logEvent(id, before.status, clean.status);
    refreshAll();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Something went wrong" };
  }
}

export type CreateState = { error?: string; ok?: number };

export async function createPost(_: CreateState, form: FormData): Promise<CreateState> {
  try {
    await requireTeam();
    const store = await db();
    const client = await store.getClient();
    const team = await store.listTeam();
    const title = String(form.get("title") ?? "").trim();
    const type = String(form.get("type") ?? "") as PostType;
    const owner_id = String(form.get("owner_id") ?? "");
    const due_date = String(form.get("due_date") ?? "");
    const go_live_date = String(form.get("go_live_date") ?? "");

    if (!title || title.length > 120) return { error: "Give the post a title (up to 120 characters)." };
    if (!POST_TYPES.includes(type)) return { error: "Pick reel or static." };
    if (!team.some((t) => t.id === owner_id)) return { error: "Pick an owner." };
    if (!isISODate(due_date) || !isISODate(go_live_date)) return { error: "Pick both dates." };
    if (go_live_date < due_date) return { error: "Go-live can't be before the due date." };

    const month = String(form.get("month") ?? "") || monthOf(todayISO());
    const post = await store.createPost({ client_id: client.id, month: monthOf(month), type, title, owner_id, due_date, go_live_date });
    await store.logEvent(post.id, null, post.status);
    refreshAll();
    return { ok: post.id };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Something went wrong" };
  }
}

export async function deletePost(id: number): Promise<ActionResult> {
  try {
    await requireTeam();
    const store = await db();
    if (!(await store.getPost(id))) return { ok: false, error: "Post not found" };
    await store.deletePost(id);
    refreshAll();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Something went wrong" };
  }
}

/** Status history for the details panel, newest first. */
export async function getPostHistory(id: number): Promise<{ ok: true; events: PostEvent[] } | { ok: false; error: string }> {
  try {
    await requireTeam();
    return { ok: true, events: await (await db()).listEvents(id) };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Couldn't load the history" };
  }
}

/*
  "Plan this month": fills the retainer's empty slots with Idea posts so the month is never blank.
  Go-live dates are spread across the days left in the month; each is due (approved) 3 days earlier.
  New posts go to the brand manager, who hands them out.
*/
export async function planMonth(monthParam: string): Promise<ActionResult & { added?: number }> {
  try {
    await requireTeam();
    const store = await db();
    const client = await store.getClient();
    const team = await store.listTeam();
    const today = todayISO();
    const month = monthOf(isISODate(monthParam) ? monthParam : today);
    if (month < monthOf(today)) return { ok: false, error: "That month has passed." };

    const posts = await store.listPosts(client.id, month);
    const need = (["reel", "static"] as const).flatMap((type) => {
      const quota = type === "reel" ? client.reels_per_month : client.statics_per_month;
      const have = posts.filter((p) => p.type === type).length;
      return Array.from({ length: Math.max(0, quota - have) }, (_, i) => ({ type, n: have + i + 1 }));
    });
    if (!need.length) return { ok: true, added: 0 };

    // interleave reels and statics so the calendar alternates
    const reels = need.filter((x) => x.type === "reel");
    const statics = need.filter((x) => x.type === "static");
    const order = Array.from({ length: Math.max(reels.length, statics.length) }, (_, i) => [reels[i], statics[i]]).flat().filter(Boolean);

    const lastDay = addDays(shiftMonth(month, 1), -1);
    const first = [addDays(today, 5), addDays(month, 4)].sort().at(-1)!; // leave room to make it
    const span = Math.max(0, daysBetween(first, lastDay));
    const owner = team.find((t) => /brand/i.test(t.role)) ?? team[0];

    for (const [i, slot] of order.entries()) {
      const goLive = addDays(first, Math.round(((i + 1) * span) / (order.length + 1)));
      const post = await store.createPost({
        client_id: client.id,
        month,
        type: slot.type,
        title: `${slot.type === "reel" ? "Reel" : "Static"} ${slot.n}: idea to come`,
        owner_id: owner.id,
        due_date: addDays(goLive, -3) < today ? today : addDays(goLive, -3),
        go_live_date: goLive,
      });
      await store.logEvent(post.id, null, post.status);
    }
    refreshAll();
    return { ok: true, added: order.length };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Something went wrong" };
  }
}

/** The dashboard's "Send to Slack now": the same morning check the cron sends, skipping posts already reminded today. */
export async function sendMorningCheck(): Promise<{ ok: true; sent: boolean; note: string } | { ok: false; error: string }> {
  try {
    await requireTeam();
    const h = await headers();
    const origin = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
    const { message, marks, counts } = await buildDailyReminders(origin);
    if (!message) return { ok: true, sent: false, note: "Nothing new to remind today. Everyone's already been told." };
    if (!(await sendSlack(message))) return { ok: true, sent: false, note: "Slack isn't connected yet (SLACK_WEBHOOK_URL)." };
    await (await db()).markReminders(marks);
    revalidatePath("/");
    const n = counts.late + counts.due_soon + counts.client_review;
    return { ok: true, sent: true, note: `Sent to Slack: ${n} ${n === 1 ? "reminder" : "reminders"}.` };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Something went wrong" };
  }
}
