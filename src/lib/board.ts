import "server-only";
import { db } from "./db";
import { isISODate, monthOf, todayISO } from "./dates";
import { byUrgency, health, stuckDays, waitingOn, waitingOnName, type Health } from "./status";
import type { Client, Post, TeamMember } from "./types";

export type Row = Post & {
  health: Health;
  waitingOn: string;
  waitingOnClient: boolean;
  stuck: number;
  ownerName: string;
};

export type Board = { client: Client; team: TeamMember[]; rows: Row[]; today: string; month: string };

/** Everything a page needs for one client and month, with the rules applied once. */
export async function loadBoard(monthParam?: string, client?: Client): Promise<Board> {
  const store = await db();
  const today = todayISO();
  const month = monthParam && isISODate(`${monthParam}-01`) ? `${monthParam}-01` : monthOf(today);
  const c = client ?? (await store.getClient());
  const [team, posts] = await Promise.all([store.listTeam(), store.listPosts(c.id, month)]);

  const rows: Row[] = posts.sort(byUrgency(today)).map((p) => {
    const w = waitingOn(p, c, team);
    return {
      ...p,
      health: health(p, today),
      waitingOn: waitingOnName(w),
      waitingOnClient: w.kind === "client",
      stuck: stuckDays(p, today),
      ownerName: team.find((t) => t.id === p.owner_id)?.name ?? "Unassigned",
    };
  });
  return { client: c, team, rows, today, month };
}
