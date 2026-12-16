export const dynamic = "force-dynamic";

import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { backendEndpoints, backendHref, tokenName } from "@/core/constants";
import { systemLogHeaders } from "@/libs/apiUtil";
import { bearer } from "@/libs/backendSession";

// System log: a batch of events from the browser (src/libs/eventLog.ts),
// passed on with the session token when there is one. Someone not signed in
// may send events too (the login page's own), so no token check here: the
// backend decides what an anonymous caller may send.
//
// Also the target of navigator.sendBeacon, so it never answers with an error
// the page would act on: a failed batch stays in the page's queue.
async function POST(req: NextRequest) {
  const token = req.cookies.get(tokenName)?.value;
  try {
    const response = await fetch(
      backendHref(backendEndpoints.systemLog.events),
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: bearer(token) } : {}),
          ...systemLogHeaders(req),
        },
        body: await req.text(),
      },
    );
    const body = await response.text();
    return new NextResponse(body || null, {
      status: response.status,
      headers: { "Content-Type": "application/json" },
    });
  } catch {
    return NextResponse.json({ error: "backend unreachable" }, { status: 502 });
  }
}

export { POST };
