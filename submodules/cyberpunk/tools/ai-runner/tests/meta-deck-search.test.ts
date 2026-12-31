import { expect, test } from "vite-plus/test";
import { evaluateTrial, runGauntlet, type Candidate, type Cell } from "../src/meta-deck-eval.ts";
import {
  assertGeneratedDeckIsStrictlyLegal,
  createAuthoredBotLabDecks,
} from "../src/legal-decks.ts";
import {
  deckKey,
  gauntletIds,
  mutate,
  pairedDifference,
  rngFor,
  summarizeCells,
} from "../src/meta-deck-search.ts";

function authored(id: string): Candidate {
  const deck = createAuthoredBotLabDecks().find((candidate) => candidate.id === id);
  if (!deck) throw new Error(`Missing deck: ${id}`);
  return { ...deck, pilotId: id };
}

test("mutations produce distinct, legal lists without changing the pilot", () => {
  const parent = authored(gauntletIds.RRG);
  const original = JSON.stringify(parent);
  const rng = rngFor("mutation-test");
  const keys = new Set<string>();
  let changedLegends = false;
  let changedMain = false;
  for (let i = 0; i < 50; i++) {
    const child = mutate(parent, rng);
    if (!child) continue;
    assertGeneratedDeckIsStrictlyLegal(child);
    expect(child.pilotId).toBe(parent.pilotId);
    expect(deckKey(child)).not.toBe(deckKey(parent));
    changedLegends ||= parent.legends.toSorted().join() !== child.legends.join();
    changedMain ||= parent.mainDeck.toSorted().join() !== child.mainDeck.join();
    keys.add(deckKey(child));
  }
  expect(keys.size).toBeGreaterThan(25);
  expect(changedLegends && changedMain).toBe(true);
  expect(JSON.stringify(parent)).toBe(original);
});

test("a mirror splits each seed pair exactly and chunking preserves the seeds", async () => {
  const deck = authored(gauntletIds.RRY);
  const cell = evaluateTrial({
    candidate: deck,
    rival: deck,
    seed: "mirror-test",
    pairs: 2,
    start: 0,
    pilot: "greedy",
  });
  for (const pair of cell.results) {
    expect([pair.first, pair.second].sort()).toEqual(["loss", "win"]);
    expect(pair.failures).toEqual([]);
  }
  await expect(
    runGauntlet({
      candidates: [deck],
      rivals: [deck],
      seed: "mirror-test",
      pairs: [2],
      pilot: "greedy",
      workers: 1,
      chunkSize: 1,
    }),
  ).resolves.toEqual([cell]);
});

test("scores opponents equally and never credits failed simulations as wins", () => {
  const cells: Cell[] = [
    {
      candidate: "brew",
      rival: "RRY",
      results: [{ first: "win", second: "invalid", failures: ["stuck"] }],
    },
    {
      candidate: "brew",
      rival: "RRG",
      results: Array.from({ length: 3 }, () => ({ first: "loss", second: "loss", failures: [] })),
    },
  ];
  expect(summarizeCells(cells)).toMatchObject({ score: 0.25, worst: 0, invalid: 1 });
  const baseline: Cell[] = cells.map((cell) => ({
    ...cell,
    candidate: "stock",
    results: cell.results.map(() => ({ first: "loss", second: "loss", failures: [] })),
  }));
  expect(pairedDifference(cells, baseline, "test")).toEqual({ lift: 0.25, low: 0.25, high: 0.25 });
});
