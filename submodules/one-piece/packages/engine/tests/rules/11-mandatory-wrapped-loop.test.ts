// Fresh Node probes load the full catalog before checking bounded loop resolution.
import { runRuleFixture } from "./run-rule-fixture.ts";
import { fileURLToPath } from "node:url";
import { expect, test } from "vite-plus/test";

// Source-only subprocesses bound a possible synchronous engine loop independently
// of Vitest. No package build or prebuilt engine is used by these public commands.
const fixture = fileURLToPath(new URL("./11-mandatory-wrapped-loop.fixture.ts", import.meta.url));

test.each([
  ["rest-grouped-finite", { status: "finished", finishReason: "emptyDeck", deck: 0 }],
  ["rest-grouped-choice", { status: "active", finishReason: null }],
  ["rest-grouped", { status: "finished", finishReason: "draw" }],
  ["rest-sequence", { status: "finished", finishReason: "draw" }],
  ["rest-false", { status: "finished", finishReason: "draw" }],
  ["sequence", { status: "finished", finishReason: "draw" }],
  ["true", { status: "finished", finishReason: "draw" }],
  ["false", { status: "finished", finishReason: "draw" }],
  ["nested", { status: "finished", finishReason: "draw" }],
  ["gated", { status: "active", finishReason: null }],
  ["finite", { status: "finished", finishReason: "emptyDeck", deck: 0 }],
  ["random", { status: "finished", finishReason: "emptyDeck", deck: 0 }],
  ["optional", { status: "active", finishReason: null }],
] as const)(
  "11-1 wrapped %s",
  (mode, expected) => {
    const output = runRuleFixture(fixture, mode);
    expect(JSON.parse(output)).toMatchObject({ ...expected, prompts: 0 });
  },
  40_000,
);
