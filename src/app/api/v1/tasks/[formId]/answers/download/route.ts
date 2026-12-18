import type { NextRequest } from "next/server";

import { backendEndpoints, backendHref } from "@/core/constants";
import { proxyFile } from "@/libs/proxyFile";

async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ formId: string }> },
) {
  const { formId } = await params;
  return proxyFile(req, () =>
    backendHref(backendEndpoints.reports.formAnswers(formId)),
  );
}

export { GET };
