export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { backendEndpoints, backendHref } from "@/core/constants";

// System log: which flows are being recorded. Public, as on the backend: the
// login page reads it before anyone is signed in.
async function GET() {
  try {
    const response = await fetch(
      backendHref(backendEndpoints.systemLog.config),
    );
    return NextResponse.json(await response.json(), {
      status: response.status,
    });
  } catch {
    return NextResponse.json({ error: "backend unreachable" }, { status: 502 });
  }
}

export { GET };
