import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, isTeamSession } from "@/lib/session";

/*
  Keeps the team pages behind the passcode. Open without it:
  /login, the client view (/c/...), the cron endpoints (they check CRON_SECRET themselves) and static files.
*/
export async function proxy(request: NextRequest) {
  if (await isTeamSession(request.cookies.get(SESSION_COOKIE)?.value)) return NextResponse.next();

  const url = request.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  const next = request.nextUrl.pathname + request.nextUrl.search;
  if (next !== "/") url.searchParams.set("next", next);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!login|c/|api/cron|_next/static|_next/image|favicon.ico|icon|robots.txt).*)"],
};
