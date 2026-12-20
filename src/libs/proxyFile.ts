import "server-only";

import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { tokenName } from "@/core/constants";
import { HttpError } from "@/core/error";
import {
  apiErrorResponse,
  checkTokenPresence,
  systemLogHeaders,
} from "@/libs/apiUtil";
import { bearer, readBackendError } from "@/libs/backendSession";

// Not proxyToBackend: this streams the raw response body (an .xlsx file)
// straight through rather than parsing it as JSON. Errors still get the
// shared apiErrorResponse treatment. `url` is only called once the caller is
// known to be signed in.
export async function proxyFile(req: NextRequest, url: () => string) {
  try {
    checkTokenPresence(req);
    const token = req.cookies.get(tokenName);
    const response = await fetch(url(), {
      method: "GET",
      headers: {
        Authorization: bearer(token!.value),
        ...systemLogHeaders(req),
      },
    });
    if (!response.ok) {
      throw new HttpError(
        response.status,
        (await readBackendError(response)) ?? response.statusText,
      );
    }
    return new NextResponse(response.body, {
      headers: {
        "Content-Type":
          response.headers.get("Content-Type") || "application/octet-stream",
        "Content-Disposition":
          response.headers.get("Content-Disposition") ||
          'attachment; filename="download"',
        "Content-Length": response.headers.get("content-length") || "",
      },
    });
  } catch (e) {
    return apiErrorResponse(e);
  }
}
