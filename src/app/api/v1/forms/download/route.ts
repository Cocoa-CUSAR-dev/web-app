import type { NextRequest } from "next/server";

import { backendEndpoints, backendHref } from "@/core/constants";
import { proxyFile } from "@/libs/proxyFile";

// What the backend's raw-data export understands, besides `sheets`.
const OPTIONS = ["from", "to", "contacts", "ids"] as const;

async function GET(req: NextRequest) {
  return proxyFile(req, () => {
    const { searchParams } = req.nextUrl;
    const query: string[] = [];
    const sheets = searchParams.get("sheets");
    if (sheets) {
      // Kept as plain commas: encodeURIComponent would make them %2C.
      const names = sheets.toUpperCase().split(",").map(encodeURIComponent);
      query.push(`sheets=${names.join(",")}`);
    }
    for (const name of OPTIONS) {
      const value = searchParams.get(name);
      if (value) query.push(`${name}=${encodeURIComponent(value)}`);
    }
    const suffix = query.length > 0 ? `?${query.join("&")}` : "";
    return backendHref(backendEndpoints.reports.rawData(suffix));
  });
}

export { GET };
