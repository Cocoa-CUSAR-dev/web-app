export const dynamic = "force-dynamic";

import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { backendEndpoints } from "@/core/constants";
import {
  apiErrorResponse,
  checkTokenPresence,
  proxyValueToBackend,
} from "@/libs/apiUtil";

// The Live page: who is doing what now. Polled every 15 s.
async function GET(req: NextRequest) {
  try {
    checkTokenPresence(req);
    const group = req.nextUrl.searchParams.get("group");
    const suffix = group ? `?group=${encodeURIComponent(group)}` : "";
    const data = await proxyValueToBackend(
      req,
      backendEndpoints.systemLog.live(suffix),
    );
    return NextResponse.json(data, { status: 200 });
  } catch (e) {
    return apiErrorResponse(e);
  }
}

export { GET };
