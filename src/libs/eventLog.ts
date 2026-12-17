// System log, browser side: what researchers and admins do, sent in batches.
//
// Same rules as the mobile app (cocoa-docs tracking-plan.md §5):
// * One queue, kept in localStorage, so a reload or a closed tab loses
//   nothing. Each event has its own event_uuid; the backend ignores one it
//   already has, so sending a batch twice is harmless.
// * "Live" events go out within LIVE_DELAY_MS; the rest wait for the next
//   live send, BULK_DELAY_MS, or BULK_BATCH of them.
// * Leaving the page (pagehide, or the tab going to the background) sends
//   what is queued with navigator.sendBeacon, which the browser finishes even
//   after the page is gone.
// * A failed send is retried after 5 s, 15 s, 60 s, then every 5 minutes.
//
// Everything goes through this app's own /api/v1/system-log/events route,
// which adds the session token. Nothing here throws: logging never gets in
// the way of the real work.

const QUEUE_KEY = "system_log_queue";
const ENDPOINT = "/api/v1/system-log/events";
const CONFIG_ENDPOINT = "/api/v1/system-log/config";

export const LIVE_DELAY_MS = 2_000;
export const BULK_DELAY_MS = 30_000;
export const BULK_BATCH = 30;
export const MAX_BATCH = 100;
export const MAX_QUEUED = 2_000;
const RETRY_MS = [5_000, 15_000, 60_000, 300_000];

export const LIVE_EVENTS = new Set([
  "flow_started",
  "step_entered",
  "step_completed",
  "flow_completed",
  "flow_abandoned",
  "validation_failed",
  "error_shown",
  "app_paused",
  "app_resumed",
  "heartbeat",
]);

/** Only recorded when the flow's "detail" tick is on. */
export const DETAIL_EVENTS = new Set([
  "field_focused",
  "field_changed",
  "screen_viewed",
  "button_clicked",
]);

export type Severity = "debug" | "info" | "warn" | "error";

export interface LogEvent {
  event_uuid: string;
  client_ts: string;
  severity: Severity;
  category: string;
  event: string;
  channel: "web";
  flow?: string;
  flow_id?: string;
  step?: string;
  seq?: number;
  form_id?: string;
  props: Record<string, unknown>;
}

export interface LogOptions {
  category: string;
  flow?: string;
  flowId?: string;
  step?: string;
  seq?: number;
  formId?: string;
  severity?: Severity;
  props?: Record<string, unknown>;
}

interface FlowTick {
  on: boolean;
  detail: boolean;
}

export interface EventLogDeps {
  fetch: typeof fetch;
  storage: Pick<Storage, "getItem" | "setItem"> | null;
  beacon: ((url: string, body: string) => boolean) | null;
  now: () => Date;
  uuid: () => string;
  liveDelayMs: number;
  bulkDelayMs: number;
}

function browserDeps(): EventLogDeps {
  const hasWindow = typeof window !== "undefined";
  return {
    fetch: (...args) => fetch(...args),
    storage: hasWindow ? window.localStorage : null,
    beacon:
      hasWindow && typeof navigator.sendBeacon === "function"
        ? (url, body) =>
            navigator.sendBeacon(
              url,
              new Blob([body], { type: "application/json" }),
            )
        : null,
    now: () => new Date(),
    uuid: () => crypto.randomUUID(),
    liveDelayMs: LIVE_DELAY_MS,
    bulkDelayMs: BULK_DELAY_MS,
  };
}

export class EventLog {
  private queue: LogEvent[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;
  private timerDue = 0;
  private inFlight: Promise<void> | null = null;
  private failures = 0;
  private flows: Record<string, FlowTick> | null = null;
  private configVersion: number | null = null;
  /** posthog.replay_enabled, from the last settings read. */
  replayEnabled = false;
  lastSentAt: Date | null = null;

  constructor(private readonly deps: EventLogDeps = browserDeps()) {
    this.load();
  }

  get queued(): number {
    return this.queue.length;
  }

  get pending(): readonly LogEvent[] {
    return this.queue;
  }

  private load() {
    try {
      const saved = this.deps.storage?.getItem(QUEUE_KEY);
      if (saved) this.queue = JSON.parse(saved) as LogEvent[];
    } catch {
      // A broken saved queue only ever held log events: drop it.
      this.queue = [];
    }
  }

  private save() {
    try {
      this.deps.storage?.setItem(QUEUE_KEY, JSON.stringify(this.queue));
    } catch {
      // Storage full or blocked: the events still go out from memory.
    }
  }

  async loadConfig(): Promise<void> {
    try {
      const response = await this.deps.fetch(CONFIG_ENDPOINT);
      if (!response.ok) return;
      const body = (await response.json()) as {
        config_version?: number;
        flows?: Record<string, FlowTick>;
        posthog_replay?: boolean;
      };
      this.configVersion = body.config_version ?? null;
      this.replayEnabled = body.posthog_replay === true;
      this.flows = body.flows ?? {};
    } catch {
      // Unknown settings: send, and let the backend decide.
    }
  }

  /** Whether the settings let this event through. Unknown settings: yes. */
  wanted(event: string, flow?: string): boolean {
    if (!this.flows || !flow) return true;
    const tick = this.flows[flow];
    if (!tick?.on) return false;
    return !DETAIL_EVENTS.has(event) || tick.detail;
  }

  log(event: string, options: LogOptions): void {
    if (!this.wanted(event, options.flow)) return;
    const withFlow = options.flow && options.flowId;
    this.queue.push({
      event_uuid: this.deps.uuid(),
      client_ts: this.deps.now().toISOString(),
      severity: options.severity ?? "info",
      category: options.category,
      event,
      channel: "web",
      ...(withFlow ? { flow: options.flow, flow_id: options.flowId } : {}),
      ...(options.step ? { step: options.step } : {}),
      ...(options.seq !== undefined ? { seq: options.seq } : {}),
      ...(options.formId ? { form_id: options.formId } : {}),
      props: options.props ?? {},
    });
    this.trim();
    this.save();
    if (LIVE_EVENTS.has(event)) this.schedule(this.deps.liveDelayMs);
    else if (this.queue.length >= BULK_BATCH) this.schedule(0);
    else this.schedule(this.deps.bulkDelayMs);
  }

  private trim() {
    if (this.queue.length <= MAX_QUEUED) return;
    this.queue = this.queue.filter((e) => e.severity !== "debug");
    if (this.queue.length > MAX_QUEUED) {
      this.queue = this.queue.slice(this.queue.length - MAX_QUEUED);
    }
  }

  /** Send sooner than planned, never later. */
  private schedule(delayMs: number) {
    const due = this.deps.now().getTime() + delayMs;
    if (this.timer && due >= this.timerDue) return;
    if (this.timer) clearTimeout(this.timer);
    this.timerDue = due;
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.flushNow();
    }, delayMs);
  }

  /** Send everything now. A second caller waits for the send running. */
  flushNow(): Promise<void> {
    this.inFlight ??= this.flush().finally(() => {
      this.inFlight = null;
    });
    return this.inFlight;
  }

  private async flush() {
    while (this.queue.length > 0) {
      const batch = this.queue.slice(0, MAX_BATCH);
      const ok = await this.send(batch, this.queue.length - batch.length);
      if (!ok) {
        const wait = RETRY_MS[Math.min(this.failures, RETRY_MS.length - 1)];
        this.failures++;
        this.schedule(wait);
        return;
      }
      this.failures = 0;
      const sent = new Set(batch.map((e) => e.event_uuid));
      this.queue = this.queue.filter((e) => !sent.has(e.event_uuid));
      this.save();
    }
  }

  private async send(batch: LogEvent[], queued: number): Promise<boolean> {
    try {
      const response = await this.deps.fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ events: batch, queued }),
        keepalive: true,
      });
      // 422: this batch can never be taken as it is; drop it rather than
      // hold every later event behind it.
      if (response.ok || response.status === 422) {
        this.lastSentAt = this.deps.now();
        if (response.ok) {
          const body = (await response.json().catch(() => ({}))) as {
            config_version?: number;
          };
          if (
            body.config_version !== undefined &&
            body.config_version !== this.configVersion
          ) {
            void this.loadConfig();
          }
        }
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  /**
   * The page is going away: hand what is queued to the browser, which sends
   * it even after the page is gone. The queue stays saved too: if the beacon
   * is refused, the next visit sends it (the backend drops repeats).
   */
  sendBeacon(): void {
    if (!this.deps.beacon || this.queue.length === 0) return;
    const batch = this.queue.slice(0, MAX_BATCH);
    const accepted = this.deps.beacon(
      ENDPOINT,
      JSON.stringify({
        events: batch,
        queued: this.queue.length - batch.length,
      }),
    );
    if (accepted) {
      const sent = new Set(batch.map((e) => e.event_uuid));
      this.queue = this.queue.filter((e) => !sent.has(e.event_uuid));
      this.save();
    }
  }

  dispose(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }
}

let instance: EventLog | null = null;
let disabled = false;

/** The one the app uses; made on first use, in the browser only. */
export function eventLog(): EventLog | null {
  if (typeof window === "undefined" || disabled) return null;
  instance ??= new EventLog();
  return instance;
}

/** For tests. */
export function setEventLog(log: EventLog | null): void {
  instance = log;
  disabled = false;
}

/** Unit tests run with the log off, so its sends never mix with theirs. */
export function disableEventLog(): void {
  instance = null;
  disabled = true;
}
