"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { isISODate, monthOf, todayISO } from "@/lib/dates";
import { SESSION_COOKIE, expectedSession, isTeamSession } from "@/lib/session";
import { POST_TYPES, STATUSES, type PostPatch, type PostType, type Status } from "@/lib/types";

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
