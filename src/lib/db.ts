import "server-only";
import { connection } from "next/server";
import seed from "@/data/seed.json";
import { addDays, monthOf, todayISO } from "./dates";
import { STATUSES, type Client, type NewPost, type Post, type PostEvent, type PostPatch, type ReminderKind, type Status, type TeamMember } from "./types";

/*
  DATA STORE
  - With SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY set: Supabase Postgres through its REST API (PostgREST).
    The service key never leaves the server (no NEXT_PUBLIC_ prefix), and RLS blocks the public key entirely.
  - Without them: an in-memory demo store seeded from src/data/seed.json, so the app runs locally
    with zero setup. Changes last until the dev server restarts.
*/

type Store = {
  getClient(): Promise<Client>;
  getClientByToken(token: string): Promise<Client | null>;
  listTeam(): Promise<TeamMember[]>;
  listPosts(clientId: string, month?: string): Promise<Post[]>;
  getPost(id: number): Promise<Post | null>;
  createPost(p: NewPost): Promise<Post>;
  updatePost(id: number, patch: PostPatch): Promise<Post>;
  deletePost(id: number): Promise<void>;
  logEvent(postId: number, from: Status | null, to: Status): Promise<void>;
  listEvents(postId: number): Promise<PostEvent[]>;
  remindersSentOn(day: string): Promise<{ post_id: number; kind: ReminderKind }[]>;
  markReminders(rows: { post_id: number; kind: ReminderKind; sent_on: string }[]): Promise<void>;
};

export const usingSupabase = () => Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);

// ---------------------------------------------------------------- Supabase (PostgREST)
async function rest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const base = process.env.SUPABASE_URL!.replace(/\/$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const res = await fetch(`${base}/rest/v1/${path}`, {
    ...init,
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      Accept: "application/json",
      ...init.headers,
    },
  });
  if (!res.ok) throw new Error(`Supabase ${res.status}: ${await res.text()}`);
  // return=minimal inserts answer 201 with an empty body, so parse only when there is text.
  const text = await res.text();
  return (text ? JSON.parse(text) : null) as T;
}

const POST_COLS =
  "select=id,client_id,month,type,title,brief,owner_id,due_date,go_live_date,status,status_changed_at";
const EVENT_COLS = "select=from_status,to_status,changed_at";

const supabaseStore: Store = {
  async getClient() {
    const rows = await rest<Client[]>("clients?select=*&order=created_at.asc&limit=1");
    if (!rows[0]) throw new Error("No client found. Run supabase/seed.sql first.");
    return rows[0];
  },
  async getClientByToken(token) {
    const rows = await rest<Client[]>(`clients?select=*&share_token=eq.${encodeURIComponent(token)}&limit=1`);
    return rows[0] ?? null;
  },
  listTeam: () => rest<TeamMember[]>("team_members?select=id,name,role,email,slack_user_id&order=name.asc"),
  listPosts: (clientId, month) =>
    rest<Post[]>(
      `posts?${POST_COLS}&client_id=eq.${encodeURIComponent(clientId)}${month ? `&month=eq.${month}` : ""}&order=due_date.asc,id.asc`,
    ),
  async getPost(id) {
    const rows = await rest<Post[]>(`posts?${POST_COLS}&id=eq.${id}`);
    return rows[0] ?? null;
  },
  async createPost(p) {
    const rows = await rest<Post[]>(`posts?${POST_COLS}`, {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify(p),
    });
    return rows[0];
  },
  async updatePost(id, patch) {
    const rows = await rest<Post[]>(`posts?${POST_COLS}&id=eq.${id}`, {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify(patch.status ? { ...patch, status_changed_at: new Date().toISOString() } : patch),
    });
    if (!rows[0]) throw new Error(`Post ${id} not found`);
    return rows[0];
  },
  async deletePost(id) {
    await rest(`posts?id=eq.${id}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
  },
  listEvents: (postId) => rest<PostEvent[]>(`post_events?${EVENT_COLS}&post_id=eq.${postId}&order=changed_at.desc,id.desc&limit=50`),
  async logEvent(postId, from, to) {
    await rest("post_events", {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ post_id: postId, from_status: from, to_status: to }),
    });
  },
  remindersSentOn: (day) => rest(`reminders_sent?select=post_id,kind&sent_on=eq.${day}`),
  async markReminders(rows) {
    if (!rows.length) return;
    await rest("reminders_sent", {
      method: "POST",
      headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
      body: JSON.stringify(rows),
    });
  },
};

// ---------------------------------------------------------------- In-memory demo store
type Memory = {
  client: Client;
  team: TeamMember[];
  posts: Post[];
  events: (PostEvent & { post_id: number })[];
  nextId: number;
  reminders: { post_id: number; kind: ReminderKind; sent_on: string }[];
};

function seedMemory(): Memory {
  const today = todayISO();
  const now = Date.now();
  const posts: Post[] = seed.posts.map((p) => ({
    id: p.id,
    client_id: seed.client.id,
    month: monthOf(today),
    type: p.type as Post["type"],
    title: p.title,
    brief: p.brief ?? "",
    owner_id: p.owner_id,
    due_date: addDays(today, p.due),
    go_live_date: addDays(today, p.go_live),
    status: p.status as Status,
    status_changed_at: new Date(now + p.changed * 86_400_000).toISOString(),
  }));
  const events = posts.flatMap((p, i) => seedHistory(p.status, seed.posts[i].changed).map((e) => ({ ...e, post_id: p.id })));
  return { client: seed.client, team: seed.team, posts, events, nextId: posts.length + 1, reminders: [] };
}

/**
  Demo history: the post walked from Idea to its current stage, one step every two days,
  arriving on its "changed" day. Mirrors the post_events rows that seed.sql writes.
*/
export function seedHistory(status: Status, changedDaysAgo: number): PostEvent[] {
  const last = STATUSES.indexOf(status);
  const at = (stepsBack: number) => new Date(Date.now() + (changedDaysAgo - stepsBack * 2) * 86_400_000).toISOString();
  const out: PostEvent[] = [{ from_status: null, to_status: "Idea", changed_at: at(last) }];
  for (let i = 1; i <= last; i++) out.push({ from_status: STATUSES[i - 1], to_status: STATUSES[i], changed_at: at(last - i) });
  return out.reverse();
}

// kept on globalThis so it survives hot reloads in dev
const g = globalThis as unknown as { __riooMemory?: Memory };
const mem = () => (g.__riooMemory ??= seedMemory());

const memoryStore: Store = {
  getClient: async () => mem().client,
  getClientByToken: async (token) => (mem().client.share_token === token ? mem().client : null),
  listTeam: async () => [...mem().team].sort((a, b) => a.name.localeCompare(b.name)),
  listPosts: async (clientId, month) =>
    mem()
      .posts.filter((p) => p.client_id === clientId && (!month || p.month === month))
      .sort((a, b) => a.due_date.localeCompare(b.due_date) || a.id - b.id)
      .map((p) => ({ ...p })),
  getPost: async (id) => {
    const p = mem().posts.find((x) => x.id === id);
    return p ? { ...p } : null;
  },
  createPost: async (n) => {
    const p: Post = { ...n, id: mem().nextId++, brief: n.brief ?? "", status: "Idea", status_changed_at: new Date().toISOString() };
    mem().posts.push(p);
    return { ...p };
  },
  updatePost: async (id, patch) => {
    const p = mem().posts.find((x) => x.id === id);
    if (!p) throw new Error(`Post ${id} not found`);
    Object.assign(p, patch, patch.status ? { status_changed_at: new Date().toISOString() } : {});
    return { ...p };
  },
  deletePost: async (id) => {
    const m = mem();
    m.posts = m.posts.filter((p) => p.id !== id);
    m.events = m.events.filter((e) => e.post_id !== id);
  },
  logEvent: async (postId, from, to) => {
    mem().events.unshift({ post_id: postId, from_status: from, to_status: to, changed_at: new Date().toISOString() });
  },
  listEvents: async (postId) =>
    mem()
      .events.filter((e) => e.post_id === postId)
      .map(({ from_status, to_status, changed_at }) => ({ from_status, to_status, changed_at })),
  remindersSentOn: async (day) => mem().reminders.filter((r) => r.sent_on === day),
  markReminders: async (rows) => {
    for (const r of rows)
      if (!mem().reminders.some((x) => x.post_id === r.post_id && x.kind === r.kind && x.sent_on === r.sent_on))
        mem().reminders.push(r);
  },
};

/** Every read happens at request time (never baked in at build), then goes to the right store. */
export async function db(): Promise<Store> {
  await connection();
  return usingSupabase() ? supabaseStore : memoryStore;
}
