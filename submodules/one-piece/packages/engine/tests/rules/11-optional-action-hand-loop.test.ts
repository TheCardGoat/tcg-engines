// Fresh Node probes load the full catalog before checking bounded loop resolution.
import { runRuleFixture } from "./run-rule-fixture.ts";
import { fileURLToPath } from "node:url";
import { expect, test } from "vite-plus/test";

// Source-only subprocesses bound a possible synchronous engine loop independently
// of Vitest. No package build or prebuilt engine is used by these public commands.
const fixture = fileURLToPath(
  new URL("./11-optional-action-hand-loop.fixture.ts", import.meta.url),
);

test.each([
  [
    "north",
    {
      status: "active",
      finishReason: null,
      prompts: 0,
      sameCharacter: true,
      stoppedLog: true,
      changedStateCanRestart: true,
    },
  ],
  [
    "nestedOuter",
    { status: "active", finishReason: null, prompts: 0, sameCharacter: true, deck: 3 },
  ],
  [
    "nestedInner",
    { status: "active", finishReason: null, prompts: 0, sameCharacter: true, deck: 3 },
  ],
  [
    "zero",
    {
      status: "active",
      finishReason: null,
      prompts: 0,
      sameCharacter: true,
      stoppedLog: true,
      changedStateCanRestart: true,
    },
  ],
  [
    "one",
    {
      status: "active",
      finishReason: null,
      prompts: 0,
      sameCharacter: true,
      stoppedLog: true,
      changedStateCanRestart: true,
    },
  ],
  [
    "large",
    {
      status: "active",
      finishReason: null,
      prompts: 0,
      sameCharacter: true,
      stoppedLog: true,
      changedStateCanRestart: true,
    },
  ],
  ["random", { status: "active", finishReason: null, prompts: 0, sameCharacter: true, deck: 1 }],
  ["finite", { status: "active", finishReason: null, prompts: 0, sameCharacter: true, deck: 1 }],
] as const)(
  "11-1 optional action hand movement %s",
  (mode, expected) => {
    const output = runRuleFixture(fixture, mode);
    expect(JSON.parse(output)).toMatchObject(expected);
  },
  40_000,
);
