// Fresh Node probes load the full catalog before checking bounded loop resolution.
import { runRuleFixture } from "./run-rule-fixture.ts";
import { fileURLToPath } from "node:url";
import { expect, test } from "vite-plus/test";

// Source-only subprocesses bound a possible synchronous engine loop independently
// of Vitest. No package build or prebuilt engine is used by these public commands.
const fixture = fileURLToPath(new URL("./11-optional-multi-moving.fixture.ts", import.meta.url));

test.each([
  ["nested", { stoppedBy: "south", restartedAfterChange: true, representativeComplete: true }],
  ["nestedZero", { stoppedBy: "south", restartedAfterChange: true, representativeComplete: true }],
  ["nestedMax", { stoppedBy: "south", restartedAfterChange: true, representativeComplete: true }],
  ["southLower", { stoppedBy: "south", restartedAfterChange: true, representativeComplete: true }],
  ["northLower", { stoppedBy: "north", restartedAfterChange: true, representativeComplete: true }],
  ["tie", { stoppedBy: "south", restartedAfterChange: true, representativeComplete: true }],
  ["max", { stoppedBy: "south", restartedAfterChange: true, representativeComplete: true }],
  [
    "northTurnSouthLower",
    { stoppedBy: "south", restartedAfterChange: true, representativeComplete: true },
  ],
  [
    "northTurnNorthLower",
    { stoppedBy: "north", restartedAfterChange: true, representativeComplete: true },
  ],
  // Equal counts use the existing turn-player stopping policy, not a claimed rule priority.
  [
    "northTurnTie",
    { stoppedBy: "north", restartedAfterChange: true, representativeComplete: true },
  ],
  ["nestedOuterNo", { deck: 3 }],
  ["nestedInnerNo", { deck: 3 }],
  ["nestedFinite", { deck: 1 }],
  ["nestedRandom", { deck: 1 }],
] as const)(
  "11-1 remaining moving declaration %s",
  (mode, expected) => {
    const output = runRuleFixture(fixture, mode);
    expect(JSON.parse(output)).toMatchObject({
      status: "active",
      finishReason: null,
      prompts: 0,
      ...expected,
    });
  },
  40_000,
);
