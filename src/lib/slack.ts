import "server-only";

export type SlackMessage = { text: string; blocks: unknown[] };

/** Posts to the Slack incoming webhook. Returns false when no webhook is configured. */
export async function sendSlack(msg: SlackMessage): Promise<boolean> {
  const url = process.env.SLACK_WEBHOOK_URL;
  if (!url) return false;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(msg),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Slack ${res.status}: ${await res.text()}`);
  return true;
}

/** Slack's mrkdwn needs &, < and > escaped in user text. */
export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export const section = (text: string) => ({ type: "section", text: { type: "mrkdwn", text } });
export const context = (text: string) => ({ type: "context", elements: [{ type: "mrkdwn", text }] });
export const header = (text: string) => ({ type: "header", text: { type: "plain_text", text, emoji: true } });
export const divider = { type: "divider" };
