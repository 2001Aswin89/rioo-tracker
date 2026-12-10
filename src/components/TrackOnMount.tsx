"use client";

import { useEffect } from "react";
import { track } from "@/lib/track";

/** Sends one GA4 event when the page opens (client view, reminder links). */
export function TrackClientView({ client }: { client: string }) {
  useEffect(() => track("client_view_opened", { client }), [client]);
  return null;
}

export function TrackReminder({ kind }: { kind: string | undefined }) {
  useEffect(() => {
    if (!kind) return;
    track("reminder_opened", { kind });
    // drop ?ref=... so a reload doesn't count twice
    const url = new URL(window.location.href);
    url.searchParams.delete("ref");
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
  }, [kind]);
  return null;
}
