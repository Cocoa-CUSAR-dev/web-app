"use client";

import { useEffect } from "react";

import { eventLog } from "@/libs/eventLog";
import { startReplay } from "@/libs/replay";
import { UserFlow } from "@/libs/userFlow";

// System log: start the browser's event queue, and tell it when the page goes
// to the background or away. Renders nothing.
function SystemLogListener() {
  useEffect(() => {
    const log = eventLog();
    if (!log) return;
    // Replay only when an admin turned it on (posthog.replay_enabled).
    void log.loadConfig().then(() => startReplay(log.replayEnabled));
    // Anything left from the last visit (a closed tab, no network).
    if (log.queued > 0) void log.flushNow();

    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        UserFlow.pagePaused();
        log.sendBeacon();
      } else {
        UserFlow.pageResumed();
      }
    };
    const onPageHide = () => log.sendBeacon();
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, []);
  return null;
}

export default SystemLogListener;
