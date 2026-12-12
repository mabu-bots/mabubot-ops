// SQLite row shapes shared by the platform store and domain logic.
// Table/column names are unchanged from the previous version, so an
// existing production database opens unconverted.

export interface WelcomeRow {
  guild_id: string;
  channel_id: string;
  message: string | null;
}

export interface PollRow {
  id: string;
  guild_id: string;
  channel_id: string;
  message_id: string;
  question: string;
  options: string[];
  ends_at_ms: number;
  created_by: string;
  closed: number;
}

export interface RecruitRow {
  id: string;
  guild_id: string;
  channel_id: string;
  message_id: string;
  title: string;
  max_members: number;
  starts_at_ms: number;
  description: string | null;
  created_by: string;
  closed: number;
}

export interface TimerRow {
  id: string;
  guild_id: string;
  channel_id: string;
  user_id: string;
  message: string;
  fires_at_ms: number;
  created_at_ms: number;
}

export interface OpsScheduleRow {
  id: string;
  guild_id: string;
  kind: string;
  days: number[] | null;
  time: string;
  channel_id: string | null;
  template_id: string;
  params: Record<string, string>;
  mode: "auto" | "draft";
  enabled: boolean;
  last_run_key: string | null;
  last_status: string | null;
  fail_streak: number;
  created_at: string;
}

export interface OpsDraftRow {
  id: number;
  guild_id: string;
  kind: string;
  title: string | null;
  body: string;
  target_channel_id: string | null;
  status: "pending" | "approved" | "rejected" | "published";
  published_url: string | null;
  created_at: string;
  decided_at: string | null;
  decided_by: string | null;
}

export interface OpsStatsDailyRow {
  guild_id: string;
  date: string;
  member_count: number | null;
  joined: number;
  left: number;
  message_count: number;
  top_channels: Array<{ channel_id: string; count: number }>;
  events_held: number;
  event_attendees: number;
}
