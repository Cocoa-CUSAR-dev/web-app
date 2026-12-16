import "@testing-library/jest-dom/vitest";

import { beforeEach } from "vitest";

import { disableEventLog } from "@/libs/eventLog";
import { UserFlow } from "@/libs/userFlow";

// System log off: pages start attempts, and a live log would send its own
// requests through the same mocked fetch the test is watching.
// tests/src/libs/eventLog.test.ts turns its own one on.
beforeEach(() => {
  disableEventLog();
  UserFlow.reset();
});
