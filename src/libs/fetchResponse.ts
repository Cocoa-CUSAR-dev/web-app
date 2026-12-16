import { httpValidStatuses } from "@/core/constants";
import { HttpError } from "@/core/error";
import { FetchOption, QueryParams } from "@/core/types";
import { flowHeaders } from "@/libs/userFlow";

const defaultHeaders = {
  headers: {
    "Content-Type": "application/json",
  },
};

async function fetchResponse(path: string, fetchOption: FetchOption) {
  const { headers, method, queryParams, signal } = fetchOption;
  const body = "body" in fetchOption ? fetchOption.body : undefined;
  const encodedQueryParams = queryParams ? encodeQueryParams(queryParams) : "";
  const finalPath = path + encodedQueryParams;
  const finalHeaders = withFlowHeaders(headers ?? defaultHeaders.headers);
  try {
    const response = await fetch(finalPath, {
      method: method,
      headers: finalHeaders,
      body: body,
      signal,
    });
    if (!response.ok) {
      if ((httpValidStatuses as readonly number[]).includes(response.status)) {
        throw new HttpError(response.status, response.statusText);
      } else {
        throw new Error(`Error: ${response.status}, ${response.statusText}`);
      }
    }
    return response;
  } catch (e) {
    // FE-6: a caller-cancelled request (AbortController.abort()) rejects
    // here too -- that's expected/routine now that callers pass a signal
    // (e.g. a stale chart request superseded by a new one), not a real
    // failure worth an error-level log.
    const isAbort = e instanceof DOMException && e.name === "AbortError";
    if (!isAbort) {
      console.error(
        e instanceof Error ? `${e.name}:${e.message}` : "Unknown Error",
      );
    }
    throw e;
  }
}

// System log: the open attempt's id, so the backend can record its end.
// Headers are passed on as given when no attempt is open.
function withFlowHeaders(headers: HeadersInit): HeadersInit {
  const extra = flowHeaders();
  if (Object.keys(extra).length === 0) return headers;
  if (headers instanceof Headers || Array.isArray(headers)) {
    const merged = new Headers(headers);
    Object.entries(extra).forEach(([k, v]) => merged.set(k, v));
    return merged;
  }
  return { ...headers, ...extra };
}

function encodeQueryParams(queryParams: QueryParams) {
  const params = new URLSearchParams();
  Object.entries(queryParams).forEach(([key, value]) => {
    if (value !== null && value !== undefined) {
      params.append(key, value.toString());
    }
  });
  const query = params.toString();
  return query ? `?${query}` : "";
}

export { fetchResponse };
