import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { POST } from "@/app/api/v1/system-log/events/route";

function request(headers: Record<string, string> = {}) {
  return new NextRequest("http://localhost/api/v1/system-log/events", {
    method: "POST",
    headers,
    body: JSON.stringify({ events: [] }),
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("POST /api/v1/system-log/events", () => {
  it("passes the batch on with the token, the client and a valid flow id", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify({ accepted: 0 }), { status: 202 }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const flowId = "6f1b2a8e-3c4d-4e5f-8a9b-0c1d2e3f4a5b";

    const response = await POST(
      request({ cookie: "token=abc", "X-Flow-Id": flowId }),
    );

    expect(response.status).toBe(202);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe("http://localhost:3001/api/v1/system-log/events");
    expect(init.headers).toMatchObject({
      Authorization: "Bearer abc",
      "X-Client": "web",
      "X-Flow-Id": flowId,
    });
  });

  it("sends without a token when no one is signed in, and drops a bad flow id", async () => {
    const fetchMock = vi.fn(async () => new Response("{}", { status: 202 }));
    vi.stubGlobal("fetch", fetchMock);

    await POST(request({ "X-Flow-Id": "not-a-uuid" }));

    const [, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(init.headers).not.toHaveProperty("Authorization");
    expect(init.headers).not.toHaveProperty("X-Flow-Id");
  });

  it("answers 502 when the backend can't be reached", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Promise.reject(new Error("down"))),
    );

    const response = await POST(request());

    expect(response.status).toBe(502);
  });
});
