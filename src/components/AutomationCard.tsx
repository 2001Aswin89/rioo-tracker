import { headers } from "next/headers";
import { buildDailyReminders } from "@/lib/reminders";
import { SendNow } from "./SendNow";
import { SlackPreview } from "./SlackPreview";

/*
  Makes the automation visible in the app: what the 9:00 morning check says today, exactly as
  Slack shows it, and a button to send it now. Reminders never change a post; they tell people.
*/
export async function AutomationCard() {
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  const [all, pending] = await Promise.all([buildDailyReminders(origin, { force: true }), buildDailyReminders(origin)]);
  const slack = Boolean(process.env.SLACK_WEBHOOK_URL);
  const alreadySent = Boolean(all.message) && !pending.message;

  return (
    <section aria-labelledby="auto-h" className="rounded-2xl border border-line bg-card">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line px-5 py-4">
        <div>
          <h2 id="auto-h" className="font-semibold">Automation · morning check</h2>
          <p className="mt-0.5 text-sm text-sub">
            Posts to Slack every day at 9:00 IST: late posts, posts due within a day, and posts the client has sat on for 2+ days. Mondays add a weekly delay report.
          </p>
        </div>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${slack ? "bg-ok-bg text-ok" : "bg-canvas text-sub"}`}>
          {slack ? "Slack connected" : "Slack not connected"}
        </span>
      </div>
      <div className="px-5 py-4">
        <p className="mb-3 text-xs font-medium tracking-wide text-sub uppercase">Today&apos;s message</p>
        {all.message ? (
          <div className="rounded-xl border border-line p-4">
            <SlackPreview blocks={all.message.blocks} />
          </div>
        ) : (
          <p className="rounded-xl border border-dashed border-line p-4 text-sm text-sub">Nothing to flag today, so no message goes out. That&apos;s the goal.</p>
        )}
        {all.message ? (
          <div className="mt-4">
            <SendNow
              blocked={
                !slack
                  ? "Add SLACK_WEBHOOK_URL to send it."
                  : alreadySent
                    ? "Today's check has gone out. New issues are picked up tomorrow."
                    : undefined
              }
            />
          </div>
        ) : null}
      </div>
    </section>
  );
}
