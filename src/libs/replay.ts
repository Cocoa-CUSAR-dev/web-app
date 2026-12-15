// System log: PostHog session replay, for watching how a tester got stuck.
//
// Off unless both are true: NEXT_PUBLIC_POSTHOG_KEY is set at build time, and
// the admin setting posthog.replay_enabled is on (read with the flow ticks).
// Nothing typed and no text on the page is recorded: every input and every
// text node is masked, so a recording shows where people clicked and how
// long they waited, not what they saw or wrote. Only recordings: no
// autocapture, no pageviews (the system log already has those).

import type { PostHog } from "posthog-js";

const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
const host = process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com";

let started: Promise<PostHog | null> | null = null;

export function replayConfigured(): boolean {
  return Boolean(key);
}

/** Start recording (once). Safe to call when replay is off: does nothing. */
export function startReplay(enabled: boolean): Promise<PostHog | null> {
  if (!enabled || !key || typeof window === "undefined") {
    return Promise.resolve(null);
  }
  started ??= import("posthog-js").then(({ default: posthog }) => {
    posthog.init(key, {
      api_host: host,
      autocapture: false,
      capture_pageview: false,
      capture_pageleave: false,
      disable_surveys: true,
      persistence: "memory",
      session_recording: {
        maskAllInputs: true,
        maskTextSelector: "*",
      },
    });
    return posthog;
  });
  return started;
}

/** Tie the recording to a person by user id only, never name or email. */
export async function identifyReplay(userId: string | undefined) {
  const posthog = await started;
  if (posthog && userId) posthog.identify(userId);
}
