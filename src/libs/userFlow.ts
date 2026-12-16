// One attempt at a task (tracking-plan.md §3) on the web: login, creating a
// form, correcting an answer, downloading the report.
//
// A page starts a UserFlow and reports its steps. The backend records the
// end (flow_completed) itself when the save arrives, because fetchResponse
// sends the open attempt's id as X-Flow-Id and this app's API routes pass it
// on. So a page calls finished() after a successful save (to stop the
// heartbeat) and abandon() when the person leaves without saving.

import { eventLog, type Severity } from "@/libs/eventLog";

export const FLOW_ID_HEADER = "X-Flow-Id";
export const HEARTBEAT_MS = 30_000;

let current: UserFlow | null = null;
let heartbeat: ReturnType<typeof setInterval> | null = null;
let inFront = true;

export class UserFlow {
  private seq = 0;
  private currentStep: string | null = null;
  private ended = false;
  private fieldTimers = new Map<string, ReturnType<typeof setTimeout>>();

  private constructor(
    readonly name: string,
    readonly id: string,
    public formId?: string,
  ) {}

  /** Start an attempt; one still open is ended as abandoned. */
  static start(
    name: string,
    options: { formId?: string; props?: Record<string, unknown> } = {},
  ): UserFlow {
    if (current && !current.ended) current.abandon("replaced");
    const flow = new UserFlow(name, crypto.randomUUID(), options.formId);
    current = flow;
    flow.log("flow_started", { props: options.props });
    startHeartbeat();
    return flow;
  }

  /** The attempt in front of the person, whose id goes out as X-Flow-Id. */
  static current(): UserFlow | null {
    return current && !current.ended ? current : null;
  }

  get isOpen(): boolean {
    return !this.ended;
  }

  get step(): string | null {
    return this.currentStep;
  }

  private log(
    event: string,
    options: {
      step?: string | null;
      severity?: Severity;
      props?: Record<string, unknown>;
    } = {},
  ) {
    if (this.ended) return;
    eventLog()?.log(event, {
      category: "flow",
      flow: this.name,
      flowId: this.id,
      step: (options.step ?? this.currentStep) || undefined,
      seq: this.seq++,
      formId: this.formId,
      severity: options.severity,
      props: options.props,
    });
  }

  /** A new step on screen; the one before it counts as completed. */
  enter(step: string): void {
    if (this.currentStep === step) return;
    if (this.currentStep) {
      this.log("step_completed", { step: this.currentStep });
    }
    this.currentStep = step;
    this.log("step_entered", { step });
  }

  /** Only the field's name and the value's length, never the value. */
  fieldChanged(field: string, length?: number): void {
    if (this.ended) return;
    const timer = this.fieldTimers.get(field);
    if (timer) clearTimeout(timer);
    this.fieldTimers.set(
      field,
      setTimeout(() => {
        this.fieldTimers.delete(field);
        this.log("field_changed", {
          props: { field, ...(length !== undefined ? { length } : {}) },
        });
      }, 1_000),
    );
  }

  invalid(fields: string[], rule?: string): void {
    this.log("validation_failed", {
      severity: "warn",
      props: { fields, ...(rule ? { rule } : {}) },
    });
  }

  /** `kind` is a short code, never the message shown. */
  error(kind: string, status?: number): void {
    this.log("error_shown", {
      severity: "warn",
      props: { kind, ...(status !== undefined ? { status } : {}) },
    });
  }

  abandon(reason: string): void {
    if (this.ended) return;
    this.log("flow_abandoned", { props: { reason } });
    this.end();
  }

  /** Saved: the backend wrote flow_completed. */
  finished(): void {
    this.end();
  }

  private end() {
    this.ended = true;
    this.fieldTimers.forEach((t) => clearTimeout(t));
    this.fieldTimers.clear();
    if (current === this) {
      current = null;
      stopHeartbeat();
    }
  }

  // ---- page in front / behind (SystemLogListener)

  static pagePaused(): void {
    inFront = false;
    current?.log("app_paused");
  }

  static pageResumed(): void {
    inFront = true;
    current?.log("app_resumed");
  }

  /** One heartbeat, if one is due. Public for tests. */
  static beat(now: Date = new Date()): void {
    const flow = UserFlow.current();
    if (!flow || !inFront) return;
    const last = eventLog()?.lastSentAt;
    if (last && now.getTime() - last.getTime() < HEARTBEAT_MS) return;
    flow.log("heartbeat");
  }

  /** For tests. */
  static reset(): void {
    current = null;
    inFront = true;
    stopHeartbeat();
  }
}

function startHeartbeat() {
  stopHeartbeat();
  if (typeof window === "undefined") return;
  heartbeat = setInterval(() => UserFlow.beat(), HEARTBEAT_MS);
}

function stopHeartbeat() {
  if (heartbeat) clearInterval(heartbeat);
  heartbeat = null;
}

/** Headers to add to a request so the backend can close the open attempt. */
export function flowHeaders(): Record<string, string> {
  const flow = UserFlow.current();
  return flow ? { [FLOW_ID_HEADER]: flow.id } : {};
}
