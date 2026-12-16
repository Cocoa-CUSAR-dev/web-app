"use client";

import { useEffect, useRef } from "react";

import { UserFlow } from "@/libs/userFlow";

// System log: the page's attempt, started when it opens and counted as
// abandoned if the page closes before finished() is called. Read it with
// `flow.current` inside handlers (it is null during the first render).
function useUserFlow(
  name: string,
  options: { formId?: string; step?: string } = {},
) {
  const flow = useRef<UserFlow | null>(null);
  const { formId, step } = options;
  useEffect(() => {
    const started = UserFlow.start(name, { formId });
    if (step) started.enter(step);
    flow.current = started;
    return () => started.abandon("closed");
  }, [name, formId, step]);
  return flow;
}

export { useUserFlow };
