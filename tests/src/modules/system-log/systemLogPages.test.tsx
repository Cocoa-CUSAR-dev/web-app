import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { glance } from "@/modules/system-log/AnalysisModule";
import LiveModule, {
  duration,
  fold,
  recordingsUrl,
} from "@/modules/system-log/LiveModule";
import type { FlowRun } from "@/modules/system-log/systemLogTypes";

function run(over: Partial<FlowRun>): FlowRun {
  return {
    flow_id: crypto.randomUUID(),
    flow: "fill_form",
    user_id: null,
    username: null,
    line_name: null,
    test_group: null,
    channel: "mobile",
    form_id: null,
    started_at: "2026-12-13T08:00:00Z",
    last_event_at: "2026-12-13T08:05:00Z",
    outcome: "completed",
    health: "green",
    last_step: null,
    active_seconds: 60,
    invalid_count: 0,
    back_count: 0,
    error_count: 0,
    paused_count: 0,
    ...over,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("glance", () => {
  it("counts finished and given-up among closed attempts, and where people gave up", () => {
    const g = glance([
      run({ active_seconds: 60 }),
      run({ active_seconds: 120, invalid_count: 2 }),
      run({ outcome: "abandoned", last_step: "question:weight" }),
      run({ outcome: "abandoned", last_step: "question:weight" }),
      run({ outcome: "open" }),
    ]);

    expect(g.attempts).toBe(5);
    expect(g.completedShare).toBe(0.5);
    expect(g.abandonedShare).toBe(0.5);
    expect(g.medianActiveSeconds).toBe(90);
    expect(g.wrongAnswersPerAttempt).toBeCloseTo(0.4);
    expect(g.dropOff).toEqual([{ step: "question:weight", count: 2 }]);
  });

  it("shows nothing rather than 0% when there are no attempts", () => {
    expect(glance([]).completedShare).toBeNull();
  });
});

describe("duration", () => {
  it("reads as seconds, minutes, then hours", () => {
    expect(duration(45)).toBe("45s");
    expect(duration(125)).toBe("2m 5s");
    expect(duration(3_900)).toBe("1h 5m");
    expect(duration(null)).toBe("–");
  });
});

describe("LiveModule", () => {
  it("lists people with the stuck ones first", async () => {
    const person = (name: string, status: string) => ({
      user_id: crypto.randomUUID(),
      username: name,
      line_name: null,
      test_group: "A",
      status,
      channel: "mobile",
      flow: "fill_form",
      flow_id: null,
      step: "question:weight",
      seconds_on_step: 120,
      seconds_since_heard: 10,
      trouble_on_step: 2,
      last_event: "heartbeat",
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        const value = url.includes("/health")
          ? {
              last_event_by_channel: { mobile: "2026-12-13T08:00:00Z" },
              events_per_minute: [1, 2],
              app_errors_last_hour: 0,
              app_warnings_last_hour: 0,
              devices_waiting: 0,
              collecting: ["fill_form"],
            }
          : {
              counts: { stuck: 1, working: 1 },
              people: [person("somchai", "working"), person("malee", "stuck")],
            };
        return new Response(JSON.stringify({ value, error: null }));
      }),
    );

    render(<LiveModule />);

    await screen.findByText("malee");
    const rows = screen.getAllByRole("row").slice(1);
    expect(rows[0]).toHaveTextContent("malee");
    expect(rows[0]).toHaveTextContent("Stuck");
    expect(rows[1]).toHaveTextContent("somchai");
    expect(
      screen.getByText("Fill a form", { selector: "span" }),
    ).toBeInTheDocument();
  });
});

describe("fold", () => {
  it("folds a run of heartbeats into one line", () => {
    const ev = (event: string, ts: string) => ({
      event_id: Math.random(),
      ts,
      client_ts: null,
      severity: "info",
      category: "flow",
      event,
      channel: "mobile",
      flow: "fill_form",
      flow_id: null,
      step: null,
      form_id: null,
      props: {},
    });
    const items = fold([
      ev("heartbeat", "2026-12-13T08:03:00Z"),
      ev("heartbeat", "2026-12-13T08:02:30Z"),
      ev("heartbeat", "2026-12-13T08:02:00Z"),
      ev("validation_failed", "2026-12-13T08:01:00Z"),
    ]);
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({ kind: "beats", count: 3 });
  });
});

describe("recordingsUrl", () => {
  it("links to the person's recordings in PostHog, or nothing when unset", () => {
    expect(recordingsUrl("u-1", "https://us.posthog.com/project/9/")).toBe(
      "https://us.posthog.com/project/9/person/u-1#activeTab=sessionRecordings",
    );
    expect(recordingsUrl("u-1", undefined)).toBeNull();
  });
});
