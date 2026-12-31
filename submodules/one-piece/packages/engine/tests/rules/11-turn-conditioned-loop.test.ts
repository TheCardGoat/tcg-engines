// Fresh Node probes load the full catalog before checking bounded loop resolution.
import { runRuleFixture } from "./run-rule-fixture.ts";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vite-plus/test";

// Source-only subprocesses bound a possible synchronous engine loop independently
// of Vitest. No package build or prebuilt engine is used by these public commands.
const fixture = fileURLToPath(new URL("./11-turn-conditioned-loop.fixture.ts", import.meta.url));

describe("11-1-1: compulsory loops with stable turn conditions", () => {
  test.each([
    ["moving", { status: "finished", finishReason: "draw", prompts: 0, pendingWork: 0 }],
    ["rest", { status: "finished", finishReason: "draw", prompts: 0, pendingWork: 0 }],
    ["restOpponent", { status: "finished", finishReason: "draw", prompts: 0, pendingWork: 0 }],
    ["false", { status: "active", finishReason: null, prompts: 0, characters: 1 }],
    [
      "finite",
      { status: "finished", finishReason: "emptyDeck", prompts: 0, deckCount: 0, pendingWork: 0 },
    ],
    ["optional", { status: "active", finishReason: null, prompts: 0, characters: 0 }],
    ["choice", { status: "active", finishReason: null, prompts: 1 }],
  ] as const)(
    "%s remains bounded without false draws",
    (mode, expected) => {
      const output = runRuleFixture(fixture, mode);
      expect(JSON.parse(output)).toMatchObject(expected);
    },
    40_000,
  );
});
