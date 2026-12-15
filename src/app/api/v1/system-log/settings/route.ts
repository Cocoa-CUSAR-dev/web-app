export const dynamic = "force-dynamic";

import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { backendEndpoints } from "@/core/constants";
import {
  apiErrorResponse,
  checkTokenPresence,
  proxyValueToBackend,
} from "@/libs/apiUtil";

// System log settings (admin): every key, its value and when it changed.
async function GET(req: NextRequest) {
  try {
    checkTokenPresence(req);
    const data = await proxyValueToBackend(
      req,
      backendEndpoints.systemLog.settings,
    );
    return NextResponse.json(data, { status: 200 });
  } catch (e) {
    return apiErrorResponse(e);
  }
}

export { GET };
