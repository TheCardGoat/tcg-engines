// Fresh Node probes load the full catalog before checking bounded loop resolution.
import { runRuleFixture } from "./run-rule-fixture.ts";
import { fileURLToPath } from "node:url";
import { expect, test } from "vite-plus/test";

// Source-only subprocesses bound a possible synchronous engine loop independently
// of Vitest. No package build or prebuilt engine is used by these public commands.
const fixture = fileURLToPath(new URL("./11-optional-don-loop.fixture.ts", import.meta.url));

test.each([
  ["mixed", { cleared: true }],
  ...["south-zero", "south-one", "south-max", "north-zero", "north-one", "north-max"].map(
    (mode) =>
      [
        mode,
        {
          status: "active",
          prompts: 0,
          donDeck: 10,
          active: 0,
          attached: 0,
          restarted: true,
          rejected: 4,
          stoppedBy: mode.startsWith("north") ? "north" : "south",
        },
      ] as const,
  ),
  ["non-turn", { status: "active", prompts: 0, rejected: 4, stoppedBy: "south" }],
  ["finite", { status: "finished", finishReason: "emptyDeck", prompts: 0 }],
  ["choice", { status: "active", prompts: 1, rejected: 0 }],
  ["up-to", { status: "active", prompts: 1, rejected: 0 }],
  ...["ledger", "restriction", "replacement"].map(
    (mode) => [mode, { status: "active", prompts: 0, rejected: 0 }] as const,
  ),
] as const)(
  "optional DON %s",
  (mode, expected) => {
    const output = runRuleFixture(fixture, mode);
    expect(JSON.parse(output)).toMatchObject(expected);
  },
  40_000,
);
