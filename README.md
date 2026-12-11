# RIOO Tracker

One tool for a client's monthly retainer (4 reels + 4 statics): a dashboard of what's late and who it's waiting on, a tracker with filters, briefs and status history, a read-only client link, and Slack reminders you can preview and send from the dashboard.

## Run it

1. `npm install` and `npm run dev`, then open http://localhost:3000. With no `.env.local` it runs on built-in demo data.
2. For a real database: create a Supabase project and run `supabase/schema.sql`, then `supabase/seed.sql`, in the SQL Editor.
3. Copy `.env.example` to `.env.local` and fill it in (Supabase, team passcode, Slack webhook, cron secret, GA4 ID).
4. Client view: `/c/<share_token>` (see the `clients` table).
5. Reminders run daily, and a delay report runs Mondays (Vercel Cron). Test: `curl -H "Authorization: Bearer $CRON_SECRET" localhost:3000/api/cron/reminders?dry=1`

GA4 events: `post_status_changed`, `post_created`, `client_view_opened`, `reminder_opened`.

## What I'd build next

- Client approve / request-changes buttons on their link, with an email nudge after 48 hours.
- Per-stage turnaround targets per client, and a TAT report.
- Handoff pings when a post moves to the next stage.
- Real accounts with roles, multiple clients and a team workload view.
