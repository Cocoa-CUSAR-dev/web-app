import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GET } from "@/app/api/v1/tasks/route";

import { makeApiRequest } from "../../../../testUtils/nextRequest";

describe("GET /api/v1/tasks", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("returns 401 without calling the backend when there is no token cookie", async () => {
    const res = await GET(makeApiRequest("/api/v1/tasks"));

    expect(res.status).toBe(401);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("returns the backend's task list with 200 on success", async () => {
    // The hub answers with the bare list; the page reads { value, error }.
    vi.mocked(fetch).mockResolvedValue(
      new Response(JSON.stringify([{ id: "1" }]), { status: 200 }),
    );

    const res = await GET(makeApiRequest("/api/v1/tasks", { token: "t" }));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ value: [{ id: "1" }], error: null });
    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining("/api/v1/forms?include=stats"),
      expect.objectContaining({
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer t",
          "X-Client": "web",
        },
      }),
    );
  });

  it("propagates the backend's error status and message", async () => {
    vi.mocked(fetch).mockResolvedValue(
      new Response(JSON.stringify({ error: "server error" }), {
        status: 500,
      }),
    );

    const res = await GET(makeApiRequest("/api/v1/tasks", { token: "t" }));

    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "server error" });
  });

  it("returns 500 for an unexpected error", async () => {
    vi.mocked(fetch).mockRejectedValue(new Error("network down"));

    const res = await GET(makeApiRequest("/api/v1/tasks", { token: "t" }));

    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "Internal Server Error" });
  });
});
