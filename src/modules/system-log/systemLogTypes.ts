// What the backend's /api/v1/system-log/* answer (backend-hub
// src/system_log/schemas.py), as this app's routes hand them on: { value }.

export const FLOWS = [
  "line_join",
  "register",
  "login",
  "fill_form",
  "create_form",
  "review_correct",
  "export_report",
] as const;
export type FlowName = (typeof FLOWS)[number];

export const FLOW_LABELS: Record<FlowName, string> = {
  line_join: "Join on LINE",
  register: "Sign up",
  login: "Log in",
  fill_form: "Fill a form",
  create_form: "Create a form",
  review_correct: "Correct an answer",
  export_report: "Download the report",
};

export type LiveStatus =
  | "stuck"
  | "lost"
  | "working"
  | "away"
  | "done"
  | "idle";

export interface LivePerson {
  user_id: string;
  username: string | null;
  /** Their LINE name, while they have no account yet. */
  line_name: string | null;
  test_group: string | null;
  status: LiveStatus;
  channel: string;
  flow: string | null;
  flow_id: string | null;
  step: string | null;
  seconds_on_step: number | null;
  seconds_since_heard: number;
  trouble_on_step: number;
  last_event: string;
}

export interface LiveData {
  counts: Record<string, number>;
  people: LivePerson[];
}

export interface LogEventRow {
  event_id: number;
  ts: string;
  client_ts: string | null;
  severity: string;
  category: string;
  event: string;
  channel: string;
  flow: string | null;
  flow_id: string | null;
  step: string | null;
  form_id: string | null;
  props: Record<string, unknown>;
}

export interface FlowRun {
  flow_id: string;
  flow: FlowName;
  user_id: string | null;
  username: string | null;
  /** Their LINE name, while they have no account yet. */
  line_name: string | null;
  test_group: string | null;
  channel: string;
  form_id: string | null;
  started_at: string;
  last_event_at: string;
  outcome: "completed" | "abandoned" | "open";
  health: "red" | "amber" | "green";
  last_step: string | null;
  active_seconds: number;
  invalid_count: number;
  back_count: number;
  error_count: number;
  paused_count: number;
}

export interface LogHealth {
  last_event_by_channel: Record<string, string>;
  events_per_minute: number[];
  app_errors_last_hour: number;
  app_warnings_last_hour: number;
  devices_waiting: number;
  collecting: string[];
}

export interface FlowTick {
  on: boolean;
  detail: boolean;
  until: string | null;
  forms: string[] | null;
}

export interface Settings {
  config_version: number;
  values: Record<string, unknown>;
}
