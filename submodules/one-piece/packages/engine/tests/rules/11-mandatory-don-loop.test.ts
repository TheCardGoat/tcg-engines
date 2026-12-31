// Fresh Node probes load the full catalog before checking bounded loop resolution.
import { runRuleFixture } from "./run-rule-fixture.ts";
import { fileURLToPath } from "node:url";
import { expect, test } from "vite-plus/test";

// Source-only subprocesses bound a possible synchronous engine loop independently
// of Vitest. No package build or prebuilt engine is used by these public commands.
const fixture = fileURLToPath(new URL("./11-mandatory-don-loop.fixture.ts", import.meta.url));

test.each([
  ["south", { status: "finished", finishReason: "draw", prompts: 0, don: 10 }],
  ["north", { status: "finished", finishReason: "draw", prompts: 0, don: 10 }],
  ["simple", { status: "finished", finishReason: "draw", prompts: 0, don: 10 }],
  ["zero", { status: "active", finishReason: null, prompts: 0, don: 10 }],
  ["once", { status: "active", finishReason: null, prompts: 0, don: 10 }],
  ["optional", { status: "active", finishReason: null, prompts: 1, don: 10 }],
  ["choice", { status: "active", finishReason: null, prompts: 1, don: 10 }],
  ["finite", { status: "finished", finishReason: "emptyDeck", prompts: 0, deck: 0, don: 10 }],
  ["ledger", { admitted: false }],
  ["restriction", { admitted: false }],
] as const)(
  "11-1 mandatory DON %s",
  (mode, expected) => {
    const output = runRuleFixture(fixture, mode);
    expect(JSON.parse(output)).toMatchObject(expected);
  },
  40_000,
);
