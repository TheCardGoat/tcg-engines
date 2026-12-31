// Fresh Node probes load the full catalog before checking bounded loop resolution.
import { runRuleFixture } from "./run-rule-fixture.ts";
import { fileURLToPath } from "node:url";
import { expect, test } from "vite-plus/test";
import { getCard } from "../../../cards/src/runtime-catalog.ts";
import { observeOptionalLoop } from "../../src/engine/optional-loop.ts";
import { MandatoryLoopDetector } from "../../src/engine/mandatory-loop.ts";
import { OnePieceTestEngine } from "../../src/index.ts";
import { candidatePoolForTarget } from "../../src/effects/targeting.ts";

test("self-only cost checks read one eligible target and no unrelated copies", () => {
  const engine = OnePieceTestEngine.create({
    hand: ["EB01-005", "ST02-002"],
    character: ["ST01-011", "ST01-011"],
  });
  const state = engine.getState();
  const id = engine.findCardInZone("south", "hand", "EB01-005");
  let reads = 0;
  const select = (zones: ("hand" | "character")[], self: boolean, minimum = 0) =>
    candidatePoolForTarget(state, "south", id, {
      player: "self",
      self,
      zones,
      count: { amount: "all" },
      filters: [
        {
          filter: "cost",
          comparison: "gte",
          get value() {
            reads++;
            return minimum;
          },
        },
      ],
    });
  expect(select(["hand", "character"], true)).toEqual({ supported: true, candidateIds: [id] });
  expect(reads).toBe(1);
  expect(select(["character"], true).candidateIds).toEqual([]);
  expect(reads).toBe(1);
  expect(select(["hand"], true, 100).candidateIds).toEqual([]);
  expect(reads).toBe(2);
  expect(select(["hand", "character"], false).candidateIds).toHaveLength(4);
  expect(reads).toBe(6);
});

const fixture = fileURLToPath(new URL("./11-cost-cache-loop.fixture.ts", import.meta.url));
test.each(["mandatory", "optional"])(
  "derived cost cache does not obscure a %s moving loop",
  (mode) => {
    const output = runRuleFixture(fixture, mode);
    expect(JSON.parse(output)).toMatchObject({
      status: mode === "mandatory" ? "finished" : "active",
      reason: mode === "mandatory" ? "draw" : null,
      prompts: 0,
      costSources: 2,
      movingSourceContributes: false,
      costs: [3, 3],
    });
  },
  40_000,
);

// Rules 11-1-1-1: a real repeated state draws; a changing deck is finite.
// Synthetic native effects deliberately give the moving object its own cache key.
test.each([
  ["own-mandatory", "draw"],
  ["own-finite", "emptyDeck"],
  ["own-choice", null],
])(
  "moving source with its own cost contribution: %s",
  (mode, reason) => {
    const output = runRuleFixture(fixture, mode!);
    expect(JSON.parse(output)).toMatchObject({
      initialMovingCost: 2,
      initialMovingContribution: true,
      status: mode === "own-choice" ? "active" : "finished",
      reason,
      prompts: 0,
      ...(mode === "own-mandatory"
        ? {
            movingZone: "trash",
            movingSourceContributes: false,
            costSources: 2,
            costs: [3, 3],
          }
        : mode === "own-finite"
          ? { deckCount: 0 }
          : { ordinaryChoice: true, movingZone: "trash" }),
    });
  },
  40_000,
);

test("loop comparison retains semantic cost results and pending choices", () => {
  const e = OnePieceTestEngine.create({ character: ["EB01-005"] });
  const source = e.findCardInZone("south", "character", "EB01-005");
  const state = structuredClone(e.getState());
  state.resolutionQueue = [
    {
      id: "proof",
      kind: "effectAction",
      sourceInstanceId: source,
      controller: "south",
      action: {
        action: "rest",
        target: { player: "self", self: true, zones: ["character"], count: { amount: 1 } },
      },
    },
  ];
  state.continuousCosts = {
    fingerprint: "cache-a",
    contributions: { fixedSource: { [source]: 1 } },
    values: { [source]: 2 },
  };
  const cacheOnly = new MandatoryLoopDetector();
  expect(cacheOnly.repeats(state)).toBe(false);
  state.continuousCosts.fingerprint = "cache-b";
  expect(cacheOnly.repeats(state)).toBe(true);
  const semantic = new MandatoryLoopDetector();
  expect(semantic.repeats(state)).toBe(false);
  state.continuousCosts.values[source] = 3;
  expect(semantic.repeats(state)).toBe(false);
  state.continuousCosts.contributions.fixedSource![source] = 2;
  expect(semantic.repeats(state)).toBe(false);
  state.continuousCosts.powerValues = { [source]: 5000 };
  expect(semantic.repeats(state)).toBe(false);
  state.continuousCosts.powerValues[source] = 6000;
  expect(semantic.repeats(state)).toBe(false);
  state.continuousCosts.powerContributions = { fixedSource: { [source]: 1000 } };
  expect(semantic.repeats(state)).toBe(false);
  state.continuousCosts.powerContributions.fixedSource![source] = 2000;
  expect(semantic.repeats(state)).toBe(false);
  state.continuousCosts.pending = {
    contributions: state.continuousCosts.contributions,
    remaining: ["fixedSource"],
    controller: "south",
    stage: 0,
    roundStart: "{}",
  };
  expect(semantic.repeats(state)).toBe(false);
  state.continuousCosts.pending.powerContributions = { fixedSource: { [source]: 1000 } };
  expect(semantic.repeats(state)).toBe(false);
  state.continuousCosts.pending.powerContributions.fixedSource![source] = 2000;
  expect(semantic.repeats(state)).toBe(false);
  state.continuousCosts.unsupported = true;
  expect(semantic.repeats(state)).toBe(false);
});

// Internal proof-policy control: changing semantic power cannot certify an
// optional repeat even when the redundant invalidation fingerprint is ignored.
test("optional loop evidence retains power values and contributions", () => {
  const card = getCard("EB01-005"),
    saved = card.effects;
  try {
    card.effects = {
      effects: [
        {
          trigger: "whenBecomesRested",
          optional: true,
          actions: [
            {
              action: "setActive",
              target: { player: "self", self: true, zones: ["character"], count: { amount: 1 } },
            },
          ],
        },
      ],
    };
    const e = OnePieceTestEngine.create({ character: [card] });
    const source = e.findCardInZone("south", "character", card);
    const state = structuredClone(e.getState());
    state.continuousCosts = {
      fingerprint: "cache-a",
      contributions: {},
      values: {},
      powerValues: { [source]: 5000 },
      powerContributions: { fixed: { [source]: 1000 } },
    };
    const readFingerprint = () => state.optionalLoopEvidence?.[0]?.fingerprint;
    const fingerprint = () => {
      state.optionalLoopEvidence = undefined;
      expect(
        observeOptionalLoop(state, {
          kind: "effectBlock",
          id: "proof",
          sourceInstanceId: source,
          controller: "south",
          trigger: "whenBecomesRested",
          blockIndex: 0,
        }),
      ).toBe("continue");
      const value = readFingerprint();
      expect(value).toBeDefined();
      return value;
    };
    const initial = fingerprint();
    state.continuousCosts.fingerprint = "cache-b";
    expect(fingerprint()).toBe(initial);
    state.continuousCosts.powerValues![source] = 6000;
    const changedValue = fingerprint();
    expect(changedValue).not.toBe(initial);
    state.continuousCosts.powerContributions!.fixed![source] = 2000;
    expect(fingerprint()).not.toBe(changedValue);
  } finally {
    card.effects = saved;
  }
});
