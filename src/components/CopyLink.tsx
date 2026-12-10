"use client";

import { useEffect, useState } from "react";

/** Shows the full client link and copies it in one click. */
export function CopyLink({ path }: { path: string }) {
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- the origin only exists in the browser
  useEffect(() => setOrigin(window.location.origin), []);
  const url = `${origin}${path}`;

  return (
    <div className="mt-3 flex gap-2">
      <a href={path} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-sub hover:text-ink">
        {url}
      </a>
      <button
        type="button"
        onClick={async () => {
          await navigator.clipboard.writeText(url);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
        className="rounded-lg bg-ink px-3 py-2 text-sm font-medium text-white hover:bg-ink/85"
      >
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}
