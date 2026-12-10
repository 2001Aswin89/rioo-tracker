import "server-only";

/*
  Vercel Cron calls the route with "Authorization: Bearer <CRON_SECRET>".
  The same header lets you trigger it by hand:  curl -H "Authorization: Bearer $CRON_SECRET" <url>
  Without CRON_SECRET set (local demo) the routes are open.
*/
export function cronAllowed(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return process.env.NODE_ENV !== "production";
  return request.headers.get("authorization") === `Bearer ${secret}`;
}
