/*
  Team access = one shared passcode (TEAM_PASSCODE). After login the browser keeps an httpOnly cookie
  holding a SHA-256 of the passcode (never the passcode itself). Changing the passcode logs everyone out.
  If TEAM_PASSCODE isn't set (local demo), the app is open.
  Used by proxy.ts and by the server actions, so it only uses Web Crypto (works in both runtimes).
*/
export const SESSION_COOKIE = "rioo_team";

export async function expectedSession(): Promise<string | null> {
  const pass = process.env.TEAM_PASSCODE;
  if (!pass) return null;
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`rioo-tracker:${pass}`));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function isTeamSession(cookieValue: string | undefined): Promise<boolean> {
  const expected = await expectedSession();
  return expected === null || cookieValue === expected;
}
