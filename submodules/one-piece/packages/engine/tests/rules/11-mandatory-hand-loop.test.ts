// Fresh Node probes load the full catalog before checking bounded loop resolution.
import { runRuleFixture } from "./run-rule-fixture.ts";
import { fileURLToPath } from "node:url";
import { expect, test } from "vite-plus/test";

// Source-only subprocesses bound a possible synchronous engine loop independently
// of Vitest. No package build or prebuilt engine is used by these public commands.
const fixture = fileURLToPath(new URL("./11-mandatory-hand-loop.fixture.ts", import.meta.url));

test.each([
  ["mandatory", { status: "finished", finishReason: "draw", prompts: 0 }],
  ["random", { status: "finished", finishReason: "emptyDeck", prompts: 0, deck: 0 }],
  ["finite", { status: "finished", finishReason: "emptyDeck", prompts: 0, deck: 0 }],
  ["optional", { status: "active", finishReason: null, prompts: 0, characters: 1 }],
] as const)(
  "11-1 hand movement %s",
  (mode, expected) => {
    const output = runRuleFixture(fixture, mode);
    expect(JSON.parse(output)).toMatchObject(expected);
  },
  40_000,
);
