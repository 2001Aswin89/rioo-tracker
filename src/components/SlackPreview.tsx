/*
  Renders a Slack Block Kit message (header / section / context / divider) close to how Slack shows it,
  so the team can see the morning check without opening Slack. Handles the bits of mrkdwn we use:
  *bold*, <url|text> links and :emoji: codes.
*/
const EMOJI: Record<string, string> = {
  red_circle: "🔴",
  large_orange_circle: "🟠",
  hourglass_flowing_sand: "⏳",
  white_check_mark: "✅",
};

type Block =
  | { type: "header"; text: { text: string } }
  | { type: "section"; text: { text: string } }
  | { type: "context"; elements: { text: string }[] }
  | { type: "divider" };

function unescape(s: string) {
  return s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
}

function Mrkdwn({ text }: { text: string }) {
  // split into links, bold runs and plain text
  const parts = text.split(/(<[^>]+>|\*[^*\n]+\*)/g).filter(Boolean);
  return (
    <>
      {parts.map((p, i) => {
        if (p.startsWith("<") && p.endsWith(">")) {
          const [url, label] = p.slice(1, -1).split("|");
          if (url.startsWith("@")) return <span key={i} className="rounded bg-[#e8f5fa] px-0.5 text-[#1264a3]">@{label ?? url.slice(1)}</span>;
          // drop the ?ref= that marks a click from Slack, so the preview doesn't count as one
          const href = url.replace(/^https?:\/\/[^/]+/, "").replace(/[?&]ref=[^#&]*/, "");
          return (
            <a key={i} href={href || "/"} className="text-[#1264a3] hover:underline">
              {unescape(label ?? url)}
            </a>
          );
        }
        if (p.startsWith("*") && p.endsWith("*")) return <strong key={i}>{emoji(p.slice(1, -1))}</strong>;
        return <span key={i}>{emoji(p)}</span>;
      })}
    </>
  );
}

const emoji = (s: string) => unescape(s.replace(/:([a-z_]+):/g, (m, k: string) => EMOJI[k] ?? m));

export function SlackPreview({ blocks, app = "RIOO Tracker" }: { blocks: unknown[]; app?: string }) {
  return (
    <div className="flex gap-2.5 text-[13px] leading-relaxed text-[#1d1c1d]">
      <span aria-hidden className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-md bg-ink text-[11px] font-bold text-white">R</span>
      <div className="min-w-0 flex-1">
        <p className="text-[13px]">
          <span className="font-bold">{app}</span>
          <span className="ml-1.5 rounded bg-[#e8e8e8] px-1 py-px text-[10px] font-semibold text-[#616061]">APP</span>
          <span className="ml-1.5 text-xs text-[#616061]">9:00 AM</span>
        </p>
        <div className="space-y-2">
          {(blocks as Block[]).map((b, i) => {
            if (b.type === "header") return <p key={i} className="text-[15px] font-bold">{b.text.text}</p>;
            if (b.type === "divider") return <hr key={i} className="border-[#e8e8e8]" />;
            if (b.type === "context")
              return (
                <p key={i} className="text-xs text-[#616061]">
                  <Mrkdwn text={b.elements[0]?.text ?? ""} />
                </p>
              );
            return (
              <p key={i} className="whitespace-pre-line break-words">
                <Mrkdwn text={b.text.text} />
              </p>
            );
          })}
        </div>
      </div>
    </div>
  );
}
