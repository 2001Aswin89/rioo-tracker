import { NextResponse } from "next/server";
import { cronAllowed } from "@/lib/cron";
import { db } from "@/lib/db";
import { buildDailyReminders } from "@/lib/reminders";
import { sendSlack } from "@/lib/slack";

/*
  Daily reminder (Vercel Cron, 9:00 IST). Query options for testing:
    ?dry=1    build the message and return it, don't send or record anything
    ?force=1  include posts already reminded today
*/
export async function GET(request: Request) {
  if (!cronAllowed(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const url = new URL(request.url);
  const dry = url.searchParams.has("dry");

  const { message, marks, counts } = await buildDailyReminders(url.origin, { force: url.searchParams.has("force") });
  if (!message) return NextResponse.json({ sent: false, reason: "nothing to remind today", counts });
  if (dry) return NextResponse.json({ sent: false, dry: true, counts, message });

  const sent = await sendSlack(message);
  if (sent) await (await db()).markReminders(marks);
  return NextResponse.json({ sent, counts, ...(sent ? {} : { reason: "SLACK_WEBHOOK_URL not set", message }) });
}
