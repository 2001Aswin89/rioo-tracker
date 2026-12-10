"use client";

import { useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { updatePost } from "@/app/actions";
import type { Row } from "@/lib/board";
import { track } from "@/lib/track";
import type { PostPatch } from "@/lib/types";

/*
  One post's edit state, shared by the desktop row and the phone card.
  Shows the new value at once (optimistic), saves through the Server Action, then flashes "Saved".
*/
export function usePostEditor(saved: Row) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [row, setOptimistic] = useOptimistic(saved, (cur: Row, patch: PostPatch) => ({ ...cur, ...patch }));

  useEffect(() => () => clearTimeout(timer.current), []);

  const save = (patch: PostPatch) =>
    start(async () => {
      setError(null);
      setOptimistic(patch);
      const res = await updatePost(saved.id, patch);
      if (!res.ok) return setError(res.error);
      if (patch.status && patch.status !== saved.status)
        track("post_status_changed", { from: saved.status, to: patch.status, post_type: saved.type });
      setJustSaved(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setJustSaved(false), 1600);
    });

  return { row, save, pending, error, justSaved };
}
