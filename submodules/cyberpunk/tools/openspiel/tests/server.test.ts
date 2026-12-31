import { describe, expect, it, vi } from "vitest";
import { choombattlerFastOracleStrategy } from "../../../packages/engine/src/automation/search/expert-oracle.ts";
import * as candidateModule from "../../../packages/engine/src/automation/search/shared.ts";
import { cyberpunkAdapter } from "../src/cyberpunk-adapter.ts";
import type { BridgePlayer } from "../src/protocol.ts";
import { cyberpunkBridgeDeckSpecs } from "../src/decks.ts";

const DECK_IDS = cyberpunkBridgeDeckSpecs.map((deck) => deck.id) as [string, string, string];

const PAIRINGS: [string, string][] = [
  [DECK_IDS[0], DECK_IDS[1]],
  [DECK_IDS[1], DECK_IDS[2]],
  [DECK_IDS[2], DECK_IDS[0]],
];

/** Play a whole game with uniform-random slots through the adapter directly. */
function playRandomGame(
  adapter: ReturnType<typeof cyberpunkAdapter>,
  session: string,
  maxSteps = 2500,
): { steps: number; terminal: boolean; rewards: [number, number] } {
  let steps = 0;
  while (steps < maxSteps) {
    const state = adapter.actor(session);
    if (state.terminal) break;
    const legal = adapter.legal(session);
    expect(legal.length, `step ${steps} should offer legal actions`).toBeGreaterThan(0);
    const pick = legal[Math.floor(Math.random() * legal.length)]!;
    const applied = adapter.apply(session, pick.slot);
    steps += 1;
    if (applied.terminal) {
      return { steps, terminal: true, rewards: applied.returns };
    }
  }
  return { steps, terminal: false, rewards: [0, 0] };
}

describe("bridge server adapter with the three first-test lists", () => {
  it("applies checkpoint mulligan temperature to the opening choice", () => {
    const adapter = cyberpunkAdapter();
    const decks: [string, string] = [DECK_IDS[0], DECK_IDS[1]];
    adapter.create("mulligan-slots", { decks, seed: "temperature:0", maxSteps: 4 });
    adapter.apply("mulligan-slots", adapter.legal("mulligan-slots")[0]!.slot);
    const opening = adapter.legal("mulligan-slots");
    const mulligan = opening.find((entry) => entry.canonical === "mulligan");
    const keep = opening.find((entry) => entry.canonical === "keepHand");
    expect(mulligan).toBeDefined();
    expect(keep).toBeDefined();
    if (!mulligan || !keep) throw new Error("Expected opening mulligan choices");
    adapter.drop("mulligan-slots");

    const obsSize = 10;
    const weights = new Float32Array(65536 * obsSize);
    weights.fill(15, mulligan.slot * obsSize, (mulligan.slot + 1) * obsSize);
    const { policyId } = adapter.loadPolicy(
      Buffer.from(weights.buffer).toString("base64"),
      obsSize,
    );
    const run = (mulliganTemperature: number) =>
      adapter.bulkSelfPlay({
        decks,
        seed: "temperature",
        games: 32,
        maxSteps: 4,
        trajectories: true,
        trajectoryObs: false,
        seatPolicies: [
          { linear: policyId, mulliganTemperature },
          { linear: policyId, mulliganTemperature },
        ],
      });
    const kept = (temperature: number) =>
      run(temperature)
        .outcomes.flatMap((outcome) => outcome.trajectory ?? [])
        .filter(
          (step) =>
            step.l.includes(mulligan.slot) && step.l.includes(keep.slot) && step.a === keep.slot,
        ).length;
    expect(kept(1)).toBe(0);
    expect(kept(10000)).toBeGreaterThan(0);
    expect(() => run(0)).toThrow(/mulliganTemperature/);
  });

  it("reports info for the game", () => {
    const adapter = cyberpunkAdapter();
    const info = adapter.info();
    expect(info.numPlayers).toBe(2);
    expect(info.actionSpaceSize).toBe(65536);
    expect(info.defaultDecks).toHaveLength(3);
  });

  it.each(PAIRINGS)(
    "plays a complete random-vs-random game: %s vs %s",
    (deckA, deckB) => {
      const adapter = cyberpunkAdapter();
      const session = `rr:${deckA}:${deckB}`;
      const created = adapter.create(session, { decks: [deckA, deckB], seed: 11 });
      expect(created.terminal).toBe(false);
      // Opening decision is the first-player choice.
      expect(created.actor).not.toBeNull();

      const game = playRandomGame(adapter, session);
      expect(game.terminal, `game should finish within cap (steps=${game.steps})`).toBe(true);
      const total = game.rewards[0] + game.rewards[1];
      expect(total).toBe(0);
      expect(Math.abs(game.rewards[0])).toBe(1);
      adapter.drop(session);
    },
    120_000,
  );

  it("keeps clone independent from the source session", () => {
    const adapter = cyberpunkAdapter();
    adapter.create("src", { decks: [DECK_IDS[0]], seed: 3 });
    adapter.create("copy", { decks: [DECK_IDS[0]], seed: 3 });
    const before = adapter.peekView("src", "p1");
    adapter.clone("src", "cloned");
    const sourceLegal = adapter.legal("src");
    const clonedLegal = adapter.legal("cloned");
    expect(clonedLegal.map((entry) => entry.slot)).toEqual(sourceLegal.map((entry) => entry.slot));
    // Apply a move to the clone only; the source view must not change.
    const pick = clonedLegal[0]!;
    adapter.apply("cloned", pick.slot);
    expect(adapter.peekView("src", "p1").stateID).toBe(before.stateID);
    expect(adapter.peekView("cloned", "p1").stateID).toBeGreaterThan(before.stateID);
    adapter.drop("src");
    adapter.drop("cloned");
  });

  it("suggest returns a legal slot for every policy", () => {
    const adapter = cyberpunkAdapter();
    adapter.create("suggest", { decks: [DECK_IDS[0], DECK_IDS[2]], seed: 5 });
    // Step the pregame choice with greedy, then exercise all policies.
    for (const policy of ["first", "random", "greedy", "expert"] as const) {
      const session = "suggest";
      const actorState = adapter.actor(session);
      if (actorState.terminal) break;
      const suggestion = adapter.suggest(session, policy);
      const legal = adapter.legal(session);
      expect(legal.find((entry) => entry.slot === suggestion.slot)).toBeDefined();
      // Walk one step so later policies see a mid-game state.
      adapter.apply(session, suggestion.slot);
    }
    // Play the rest out randomly so the session never leaks between tests.
    playRandomGame(adapter, "suggest");
    adapter.drop("suggest");
  });

  it("reports a step-cap draw without a forced concession", () => {
    const adapter = cyberpunkAdapter({ maxActions: 4 });
    adapter.create("capped", { decks: [DECK_IDS[1]], seed: 2, maxSteps: 4 });
    let steps = 0;
    while (steps < 10) {
      const state = adapter.actor("capped");
      if (state.terminal) break;
      const legal = adapter.legal("capped");
      const pick = legal[Math.floor(Math.random() * legal.length)]!;
      const applied = adapter.apply("capped", pick.slot);
      steps += 1;
      if (applied.terminal) {
        expect(applied.forcedEnd).toBe(true);
        expect(applied.terminationReason).toBe("max_steps");
        expect(applied.forcedConcede).toBeNull();
        expect(applied.returns).toEqual([0, 0]);
        break;
      }
    }
    expect(adapter.actor("capped").terminal).toBe(true);
    adapter.drop("capped");
  });

  it("dispatches oracle-fast to the fast oracle rather than greedy", () => {
    const adapter = cyberpunkAdapter();
    adapter.create("fast-oracle", { decks: [DECK_IDS[0], DECK_IDS[1]], seed: 5 });
    for (let guard = 0; guard < 30; guard++) {
      const actor = adapter.actor("fast-oracle").actor!;
      if (!adapter.peekView("fast-oracle", actor).prompt?.choice) break;
      adapter.apply("fast-oracle", adapter.legal("fast-oracle")[0]!.slot);
    }
    const actor = adapter.actor("fast-oracle").actor!;
    expect(adapter.peekView("fast-oracle", actor).prompt?.choice).toBeFalsy();
    const oracle = vi.spyOn(choombattlerFastOracleStrategy, "decideAction").mockReturnValue({
      kind: "stuck",
      reason: "fast oracle fixture",
    });
    try {
      const suggested = adapter.suggest("fast-oracle", "oracle-fast");
      expect(oracle).toHaveBeenCalledOnce();
      expect(suggested.fallback).toBe("fast oracle fixture");
      expect(adapter.legal("fast-oracle").map((entry) => entry.slot)).toContain(suggested.slot);
    } finally {
      oracle.mockRestore();
      adapter.drop("fast-oracle");
    }
  });

  it("retains the cause of a concede action inserted by the harness", () => {
    const adapter = cyberpunkAdapter();
    adapter.create("fallback-concede", { decks: [DECK_IDS[0], DECK_IDS[1]], seed: 5 });
    for (let guard = 0; guard < 30; guard++) {
      const actor = adapter.actor("fallback-concede").actor!;
      if (!adapter.peekView("fallback-concede", actor).prompt?.choice) break;
      adapter.apply("fallback-concede", adapter.legal("fallback-concede")[0]!.slot);
    }
    const actor = adapter.actor("fallback-concede").actor!;
    expect(adapter.peekView("fallback-concede", actor).prompt?.choice).toBeFalsy();
    const missingCandidates = vi
      .spyOn(candidateModule, "enumerateCandidateActions")
      .mockReturnValue([]);
    try {
      const legal = adapter.legal("fallback-concede");
      expect(legal).toHaveLength(1);
      expect(legal[0]!.canonical).toContain("concede");
      const result = adapter.apply("fallback-concede", legal[0]!.slot);
      expect(result.terminationReason).toBe("forced_concede");
      expect(result.forcedConcede).toBe(actor);
      expect(result.returns).toEqual(actor === "p1" ? [-1, 1] : [1, -1]);
    } finally {
      missingCandidates.mockRestore();
      adapter.drop("fallback-concede");
    }
  });
});

export type { BridgePlayer };
// Deterministic public-action replay of a game with more than 32 legal adjustments.
it("offers every legal Gig adjustment even when there are more than 32", () => {
  const adapter = cyberpunkAdapter();
  const session = "many-adjustments";
  adapter.create(session, {
    seed: "train:203492830:1:1:teacher-seat-1:1",
    decks: ["openspiel-4b2g-towerfall-control", "openspiel-4r2g-smasher-steel-dragon"],
    maxSteps: 500,
  });
  const actions = [
    37596, 15161, 6836, 57828, 27799, 52948, 46516, 26319, 18015, 54402, 32144, 49561, 50120, 26636,
    59525, 26319, 65330, 63744, 34660, 22673, 26319, 52757, 62635, 59036, 21845, 59180, 52948,
    16264, 17052, 54105, 51488, 63169, 26319, 18015, 19048, 3621, 37248, 48436, 48122, 37697, 11886,
    42173, 3314, 1693, 17052, 26319, 65330, 17911, 17988, 48122, 18813, 17052, 58935, 21845, 55952,
    35968, 33913, 65456, 26319, 39409, 49811, 56050, 1693, 17052, 37697, 14323, 26319, 57828, 52365,
    55214, 9191, 36349, 11208, 37211, 38733, 56119, 16930, 28624, 21845, 53603, 31487, 49561, 7036,
    26319, 17197, 6689, 46934, 36703, 5196, 43724, 37697, 34935, 26319, 25224, 8798, 21845, 32704,
    52365, 5986, 27423, 17911, 18813, 24647, 26319, 49811, 42173, 13222, 37697, 48984, 26319, 49811,
    62635, 56515, 25224, 21845, 14029, 49561, 39465, 52365, 2655, 9191, 17911, 26319, 35997, 37697,
    18140, 6689, 42173, 3314, 56830, 28739,
  ];
  for (const slot of actions) adapter.apply(session, slot, 2);
  const legal = adapter.legal(session);
  expect(legal.length).toBeGreaterThan(32);
  const choice = legal.find(
    (entry) => entry.canonical.includes("die=gd_42228130") && entry.canonical.includes("value=16"),
  );
  expect(choice).toBeDefined();
  if (!choice) throw new Error("Expected the previously omitted adjustment");
  expect(adapter.apply(session, choice.slot).forcedEnd).toBe(false);
  adapter.drop(session);
});
