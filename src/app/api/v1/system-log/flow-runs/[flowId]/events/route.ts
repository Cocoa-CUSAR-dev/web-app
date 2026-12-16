export const dynamic = "force-dynamic";

import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { backendEndpoints } from "@/core/constants";
import {
  apiErrorResponse,
  checkTokenPresence,
  proxyValueToBackend,
} from "@/libs/apiUtil";

// Every event of one attempt, in order.
async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ flowId: string }> },
) {
  try {
    checkTokenPresence(req);
    const { flowId } = await params;
    const data = await proxyValueToBackend(
      req,
      backendEndpoints.systemLog.flowRunEvents(flowId),
    );
    return NextResponse.json(data, { status: 200 });
  } catch (e) {
    return apiErrorResponse(e);
  }
}

export { GET };
