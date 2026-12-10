"use client";

import { useActionState } from "react";
import { login, type LoginState } from "@/app/actions";

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});
  return (
    <form action={action} className="mt-5 space-y-3">
      <input type="hidden" name="next" value={next} />
      <label className="block text-sm">
        Passcode
        <input
          name="passcode"
          type="password"
          required
          autoFocus
          autoComplete="current-password"
          className="mt-1 w-full rounded-lg border border-line px-3 py-2"
        />
      </label>
      {state.error ? (
        <p role="alert" className="text-sm text-late">
          {state.error}
        </p>
      ) : null}
      <button disabled={pending} className="w-full rounded-lg bg-ink py-2 font-medium text-white hover:bg-ink/85 disabled:opacity-60">
        {pending ? "Checking…" : "Sign in"}
      </button>
    </form>
  );
}
