import { afterEach, describe, expect, it, vi } from "vitest";

import { EventLog, type EventLogDeps, setEventLog } from "@/libs/eventLog";
import { flowHeaders, UserFlow } from "@/libs/userFlow";

type Batch = { events: { event: string; event_uuid: string; seq?: number }[] };

function server(status = 202, flows?: Record<string, unknown>) {
  const batches: Batch[] = [];
  const state = { status };
  const fetchMock = vi.fn(
    async (url: RequestInfo | URL, init?: RequestInit) => {
      if (!init?.method) {
        return new Response(
          JSON.stringify({ config_version: 1, flows: flows ?? {} }),
        );
      }
      batches.push(JSON.parse(init.body as string) as Batch);
      return new Response(JSON.stringify({ accepted: 1, config_version: 1 }), {
        status: state.status,
      });
    },
  );
  const sent = () => batches.flatMap((b) => b.events.map((e) => e.event));
  return { batches, fetchMock, sent, state };
}

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  };
}

let n = 0;
function makeLog(
  fetchMock: typeof fetch,
  extra: Partial<EventLogDeps> = {},
): EventLog {
  return new EventLog({
    fetch: fetchMock,
    storage: memoryStorage(),
    beacon: null,
    now: () => new Date(),
    uuid: () => `00000000-0000-4000-8000-${String(n++).padStart(12, "0")}`,
    liveDelayMs: 0,
    bulkDelayMs: 3_600_000,
    ...extra,
  });
}

afterEach(() => {
  UserFlow.reset();
});

describe("EventLog", () => {
  it("sends a live event at once, with the bulk ones waiting before it", async () => {
    const s = server();
    const log = makeLog(s.fetchMock as typeof fetch);

    log.log("field_changed", { category: "flow" });
    await Promise.resolve();
    expect(s.batches).toHaveLength(0);

    log.log("step_entered", { category: "flow" });
    await vi.waitFor(() => expect(log.queued).toBe(0));

    expect(s.sent()).toEqual(["field_changed", "step_entered"]);
    log.dispose();
  });

  it("keeps the events after a failed send, and sends the same ids again", async () => {
    const s = server(503);
    const log = makeLog(s.fetchMock as typeof fetch);
    log.log("field_changed", { category: "flow" });

    await log.flushNow();
    expect(log.queued).toBe(1);

    s.state.status = 202;
    await log.flushNow();
    expect(log.queued).toBe(0);
    const ids = s.batches.map((b) => b.events[0].event_uuid);
    expect(new Set(ids).size).toBe(1);
    log.dispose();
  });

  it("drops a batch the backend can never take (422)", async () => {
    const s = server(422);
    const log = makeLog(s.fetchMock as typeof fetch);
    log.log("field_changed", { category: "flow" });

    await log.flushNow();

    expect(log.queued).toBe(0);
    log.dispose();
  });

  it("keeps the queue in storage for the next visit", async () => {
    const storage = memoryStorage();
    const offline = server(503);
    const first = makeLog(offline.fetchMock as typeof fetch, { storage });
    first.log("field_changed", { category: "flow" });
    first.dispose();

    const s = server();
    const second = makeLog(s.fetchMock as typeof fetch, { storage });
    await second.flushNow();

    expect(s.sent()).toEqual(["field_changed"]);
    second.dispose();
  });

  it("hands the queue to the browser when the page goes away", () => {
    const beacon = vi.fn(() => true);
    const log = makeLog(server().fetchMock as typeof fetch, { beacon });
    log.log("field_changed", { category: "flow" });

    log.sendBeacon();

    expect(beacon).toHaveBeenCalledWith(
      "/api/v1/system-log/events",
      expect.stringContaining("field_changed"),
    );
    expect(log.queued).toBe(0);
    log.dispose();
  });

  it("skips flows that are off, and detail events without their tick", async () => {
    const s = server(202, {
      login: { on: false, detail: false },
      create_form: { on: true, detail: false },
    });
    const log = makeLog(s.fetchMock as typeof fetch);
    await log.loadConfig();

    expect(log.wanted("step_entered", "login")).toBe(false);
    expect(log.wanted("step_entered", "create_form")).toBe(true);
    expect(log.wanted("field_changed", "create_form")).toBe(false);
    expect(log.wanted("line_linked")).toBe(true);
    log.dispose();
  });
});

describe("UserFlow", () => {
  it("numbers its events, ends once, and stops sending X-Flow-Id", async () => {
    const s = server();
    const log = makeLog(s.fetchMock as typeof fetch);
    setEventLog(log);

    const flow = UserFlow.start("create_form");
    expect(flowHeaders()).toEqual({ "X-Flow-Id": flow.id });
    flow.enter("details");
    flow.enter("save");
    flow.abandon("closed");
    flow.abandon("closed");
    await log.flushNow();

    const events = s.batches.flatMap((b) => b.events);
    expect(events.map((e) => e.event)).toEqual([
      "flow_started",
      "step_entered",
      "step_completed",
      "step_entered",
      "flow_abandoned",
    ]);
    expect(events.map((e) => e.seq)).toEqual([0, 1, 2, 3, 4]);
    expect(flowHeaders()).toEqual({});
    log.dispose();
  });

  it("beats only when nothing was sent lately and the page is in front", async () => {
    // After a send the log rereads the settings: login must be switched on.
    const s = server(202, { login: { on: true, detail: false } });
    const log = makeLog(s.fetchMock as typeof fetch);
    setEventLog(log);
    UserFlow.start("login");
    await log.flushNow();
    const sentAt = log.lastSentAt!.getTime();

    UserFlow.beat(new Date(sentAt + 5_000));
    expect(log.queued).toBe(0);

    UserFlow.beat(new Date(sentAt + 31_000));
    expect(log.pending.at(-1)?.event).toBe("heartbeat");

    UserFlow.pagePaused();
    await log.flushNow();
    UserFlow.beat(new Date(sentAt + 300_000));
    expect(s.sent().filter((e) => e === "heartbeat")).toHaveLength(1);
    log.dispose();
  });
});
