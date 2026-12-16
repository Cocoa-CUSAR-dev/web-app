export const dynamic = "force-dynamic";

import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { backendEndpoints } from "@/core/constants";
import {
  apiErrorResponse,
  checkTokenPresence,
  proxyValueToBackend,
} from "@/libs/apiUtil";

// Change one setting (admin). The backend checks the value.
async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ key: string }> },
) {
  try {
    checkTokenPresence(req);
    const { key } = await params;
    const data = await proxyValueToBackend(
      req,
      backendEndpoints.systemLog.setting(key),
      { method: "PUT", body: await req.text() },
    );
    return NextResponse.json(data, { status: 200 });
  } catch (e) {
    return apiErrorResponse(e);
  }
}

export { PUT };
