export const dynamic = "force-dynamic";

import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { backendEndpoints } from "@/core/constants";
import {
  apiErrorResponse,
  checkTokenPresence,
  proxyValueToBackend,
} from "@/libs/apiUtil";

// Is the log itself working: last event per channel, queues, errors.
async function GET(req: NextRequest) {
  try {
    checkTokenPresence(req);
    const data = await proxyValueToBackend(
      req,
      backendEndpoints.systemLog.health,
    );
    return NextResponse.json(data, { status: 200 });
  } catch (e) {
    return apiErrorResponse(e);
  }
}

export { GET };
