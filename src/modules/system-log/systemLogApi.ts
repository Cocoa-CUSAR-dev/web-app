import type { DefaultResponseType } from "@/core/types";
import { fetchResponse } from "@/libs/fetchResponse";
import type { Form } from "@/modules/form/route-form-edit/formEditTypes";

import type {
  FlowRun,
  LiveData,
  LogEventRow,
  LogHealth,
  Settings,
} from "./systemLogTypes";

async function get<T>(
  path: string,
  queryParams?: Record<string, string | undefined>,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetchResponse(path, {
    method: "GET",
    queryParams,
    signal,
  });
  return ((await response.json()) as DefaultResponseType<T>).value;
}

const systemLogApi = {
  live: (group?: string, signal?: AbortSignal) =>
    get<LiveData>("/api/v1/system-log/live", { group }, signal),
  personEvents: (userId: string) =>
    get<LogEventRow[]>(
      `/api/v1/system-log/live/${encodeURIComponent(userId)}/events`,
    ),
  health: () => get<LogHealth>("/api/v1/system-log/health"),
  flowRuns: (filters: {
    flow?: string;
    since?: string;
    until?: string;
    group?: string;
  }) => get<FlowRun[]>("/api/v1/system-log/flow-runs", filters),
  flowRunEvents: (flowId: string) =>
    get<LogEventRow[]>(
      `/api/v1/system-log/flow-runs/${encodeURIComponent(flowId)}/events`,
    ),
  settings: () => get<Settings>("/api/v1/system-log/settings"),
  // For the test-code form picker: the existing form routes.
  forms: () => get<{ formId: string; title: string }[]>("/api/v1/forms"),
  form: (formId: string) =>
    get<Form>(`/api/v1/forms/${encodeURIComponent(formId)}`),
  saveSetting: async (key: string, value: unknown) => {
    const response = await fetchResponse(
      `/api/v1/system-log/settings/${encodeURIComponent(key)}`,
      { method: "PUT", body: JSON.stringify({ value }) },
    );
    return ((await response.json()) as DefaultResponseType<Settings>).value;
  },
};

export { systemLogApi };
