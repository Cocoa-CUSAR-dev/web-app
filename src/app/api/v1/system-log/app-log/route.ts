export const dynamic = "force-dynamic";

import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { backendEndpoints } from "@/core/constants";
import {
  apiErrorResponse,
  checkTokenPresence,
  proxyValueToBackend,
} from "@/libs/apiUtil";

// Warnings and errors from the backend (admin).
async function GET(req: NextRequest) {
  try {
    checkTokenPresence(req);
    const query = req.nextUrl.searchParams.toString();
    const data = await proxyValueToBackend(
      req,
      backendEndpoints.systemLog.appLog(query ? `?${query}` : ""),
    );
    return NextResponse.json(data, { status: 200 });
  } catch (e) {
    return apiErrorResponse(e);
  }
}

export { GET };
