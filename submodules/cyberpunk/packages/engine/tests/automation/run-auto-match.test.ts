import { describe, expect, test } from "vite-plus/test";
import {
  firstLegalStrategy,
  randomStrategy,
  runAutoMatch,
  type AutoMatchResult,
} from "../../src/automation/index.ts";
import { createAutoMatchCycleDetector } from "../../src/automation/public-view-hash.ts";
import { createMatchState } from "../../src/state/initial-state.ts";
import { LocalEngine } from "../../src/transport/local-engine.ts";
import { createTestCatalog, createTestDecks, createTestPlayers } from "./fixtures.ts";

function run(seed: string, strategies: Parameters<typeof runAutoMatch>[0]["strategies"]) {
  return runAutoMatch({
    players: createTestPlayers(),
    decks: createTestDecks(),
    strategies,
    catalog: createTestCatalog(),
    seed,
    maxSteps: 1500,
  });
}

function expectResultIsClean(result: AutoMatchResult, seed: string) {
  // The harness must always return one of these reasons. Anything else means
  // a strategy or engine bug we should investigate.
  expect(
    ["winCondition", "concede", "deckOut", "maxSteps", "stuck"].includes(result.reason),
    `seed=${seed} reason=${result.reason}`,
  ).toBe(true);
  // Illegal moves are *always* a bug — strategies must never craft a move the
  // engine rejects when the boundary types are honoured.
  expect(result.reason).not.toBe("illegal");
  for (const entry of result.log) {
    expect(entry.result.kind).not.toBe("illegal");
  }
}

describe("automatic match cycle detection", () => {
  function initialView() {
    const players = createTestPlayers();
    const engine = new LocalEngine(
      createMatchState({
        players,
        deckLists: createTestDecks(),
        catalog: createTestCatalog(),
        seed: "public-cycle",
      }),
    );
    return engine.getFilteredView(players[0].id);
  }

  test("requires eight equal boards, even when the prompt and combat status match", () => {
    const repeated = createAutoMatchCycleDetector();
    const view = initialView();
    for (let stateID = 1; stateID <= 7; stateID++) {
      expect(repeated({ ...view, stateID })).toBe(false);
    }
    expect(repeated({ ...view, stateID: 8, overtimeActive: !view.overtimeActive })).toBe(false);
    expect(repeated({ ...view, stateID: 9 })).toBe(true);
  });

  test("evicts old matches even when intervening steps need no full comparison", () => {
    const repeated = createAutoMatchCycleDetector();
    const view = initialView();
    for (let step = 0; step < 7; step++) expect(repeated(view)).toBe(false);
    for (let turn = 1; turn <= 57; turn++) {
      expect(repeated({ ...view, turnNumber: view.turnNumber + turn })).toBe(false);
    }
    // Each of the next seven observations displaces an old occurrence.
    for (let step = 0; step < 7; step++) expect(repeated(view)).toBe(false);
    expect(repeated(view)).toBe(true);
  });
});

describe("runAutoMatch", () => {
  test("first-legal vs first-legal terminates", () => {
    const result = run("first-vs-first", [firstLegalStrategy, firstLegalStrategy]);
    expectResultIsClean(result, "first-vs-first");
    expect(result.log.length).toBeGreaterThan(0);
  });

  test("random vs random terminates across multiple seeds", () => {
    const seeds = ["s1", "s2", "s3"];
    for (const seed of seeds) {
      const result = run(seed, [randomStrategy, randomStrategy]);
      expectResultIsClean(result, seed);
    }
  });

  test("random vs first-legal terminates", () => {
    const result = run("rand-vs-first", [randomStrategy, firstLegalStrategy]);
    expectResultIsClean(result, "rand-vs-first");
  });

  test("turns a step-cap failure into a deterministic terminal concession", () => {
    const result = runAutoMatch({
      players: createTestPlayers(),
      decks: createTestDecks(),
      strategies: [firstLegalStrategy, firstLegalStrategy],
      catalog: createTestCatalog(),
      seed: "max-step-concession",
      maxSteps: 1,
    });

    expect(result.reason).toBe("maxSteps");
    expect(result.automationConcessionApplied).toBe(true);
    expect(result.winnerId).not.toBeNull();
  });
});
