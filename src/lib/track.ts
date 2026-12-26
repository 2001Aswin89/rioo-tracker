"use client";

import { sendGAEvent } from "@next/third-parties/google";

/*
  GA4 events that matter (no names or emails in parameters):
  - post_status_changed  { from, to, post_type }     the work moving through stages
  - post_created         { post_type }               the tracker used for planning
  - client_view_opened   { client }                  clients using the link instead of WhatsApp
  - reminder_opened      { kind }                    reminders leading to action
*/
type Events = {
  post_status_changed: { from: string; to: string; post_type: string };
  post_created: { post_type: string };
  client_view_opened: { client: string };
  reminder_opened: { kind: string };
};

export function track<E extends keyof Events>(event: E, params: Events[E]) {
  if (!process.env.NEXT_PUBLIC_GA_ID) {
    if (process.env.NODE_ENV === "development") console.info("[ga]", event, params);
    return;
  }
  send(event, params, 0);
}

/*
  Events fired the moment a page opens (client_view_opened, reminder_opened) run before Google's
  init script has created window.dataLayer, and sendGAEvent silently drops them. So wait for it
  (every 250 ms, up to 10 s) and send then. By that point the init script has already queued
  'js' and 'config', so the event goes to the right property.
*/
function send(event: string, params: object, tries: number) {
  if ((window as Window & { dataLayer?: unknown[] }).dataLayer) {
    sendGAEvent("event", event, params);
  } else if (tries < 40) {
    setTimeout(() => send(event, params, tries + 1), 250);
  }
}
