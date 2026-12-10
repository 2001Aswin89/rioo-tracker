export const STATUSES = ["Idea", "Script", "Shoot", "Edit", "Client review", "Approved", "Live"] as const;
export type Status = (typeof STATUSES)[number];

export const POST_TYPES = ["reel", "static"] as const;
export type PostType = (typeof POST_TYPES)[number];

export type Client = {
  id: string;
  name: string;
  contact_name: string;
  contact_email: string;
  share_token: string;
  reels_per_month: number;
  statics_per_month: number;
};

export type TeamMember = {
  id: string;
  name: string;
  role: string;
  email: string;
  slack_user_id: string | null;
};

export type Post = {
  id: number;
  client_id: string;
  month: string; // YYYY-MM-01
  type: PostType;
  title: string;
  brief: string;
  owner_id: string;
  due_date: string; // YYYY-MM-DD: must be Approved by this day
  go_live_date: string; // YYYY-MM-DD: published on this day
  status: Status;
  status_changed_at: string; // ISO timestamp
};

export type PostPatch = Partial<Pick<Post, "title" | "brief" | "owner_id" | "due_date" | "go_live_date" | "status" | "type">>;

export type NewPost = Pick<Post, "client_id" | "month" | "type" | "title" | "owner_id" | "due_date" | "go_live_date"> & { brief?: string };

/** One row of a post's status history. from_status is null when the post was created. */
export type PostEvent = { from_status: Status | null; to_status: Status; changed_at: string };

export type ReminderKind = "late" | "due_soon" | "client_review";
