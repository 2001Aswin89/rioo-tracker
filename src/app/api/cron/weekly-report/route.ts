import { NextResponse } from "next/server";
import { cronAllowed } from "@/lib/cron";
import { buildWeeklyReport } from "@/lib/reminders";
import { sendSlack } from "@/lib/slack";

/* Weekly delay report (Vercel Cron, Mondays 9:00 IST). ?dry=1 returns the message without sending. */
export async function GET(request: Request) {
  if (!cronAllowed(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const url = new URL(request.url);
  const message = await buildWeeklyReport(url.origin);
  if (url.searchParams.has("dry")) return NextResponse.json({ sent: false, dry: true, message });
  const sent = await sendSlack(message);
  return NextResponse.json({ sent, ...(sent ? {} : { reason: "SLACK_WEBHOOK_URL not set", message }) });
}
