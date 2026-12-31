import { expect, it } from "vitest";
import { riftboundActionPresentations } from "./action-presentation";

it("composes actions and retains repeated action identities in engine order", () => {
  const result = riftboundActionPresentations([
    { sequence: 1, type: "discarded", card: "cost" },
    { sequence: 2, type: "damage", card: "target", amount: 3 },
    { sequence: 3, type: "draw", amount: 1 },
    { sequence: 4, type: "draw", amount: 1 },
    { sequence: 5, type: "buffed", card: "ally", amount: 1 },
  ]);
  expect(result.map((entry) => entry.eventId)).toEqual([1, 2, 3, 4, 5]);
  expect(result.map((entry) => entry.cue)).toEqual([
    "card.discard",
    "combat.hit",
    "card.draw",
    "card.draw",
    "stat.increase",
  ]);
});

it("does not invent a hit, shuffle or effect for prevention, recycle or unknown events", () => {
  const result = riftboundActionPresentations([
    { sequence: 1, type: "damage", amount: 0 },
    { sequence: 2, type: "damagePrevented", amount: 2 },
    { sequence: 3, type: "recycled", card: "card" },
    { sequence: 4, type: "lookedAtDeck" },
  ]);
  expect(result.map((entry) => entry.cue)).toEqual(["damage.prevent", "card.move"]);
});

it("uses one stat beat for a token and its resulting Might, including decreases", () => {
  const result = riftboundActionPresentations([
    { sequence: 1, type: "buffed", card: "unit", amount: 1 },
    { sequence: 2, type: "mightChanged", card: "unit", amount: 2 },
    { sequence: 3, type: "mightChanged", card: "unit", amount: -2 },
    { sequence: 4, type: "countered", card: "spell", source: "counter" },
  ]);
  expect(result.map((entry) => entry.cue)).toEqual([
    "stat.increase",
    "stat.decrease",
    "effect.counter",
  ]);
  expect(result.map((entry) => entry.eventId)).toEqual([2, 3, 4]);
});

it("preserves distinct accepted discard and destruction instructions", () => {
  const entries = riftboundActionPresentations([
    { sequence: 1, type: "discarded", card: "destroyed" },
    { sequence: 2, type: "killed", card: "destroyed" },
    { sequence: 3, type: "discarded", card: "cost" },
    { sequence: 4, type: "mightChanged", card: "unit" },
  ]);
  expect(entries.map((entry) => [entry.eventId, entry.cue])).toEqual([
    [1, "card.discard"],
    [2, "card.destroy"],
    [3, "card.discard"],
  ]);
});

it("gives each confirmed shuffle one shared cue and keeps its public pile", () => {
  const entries = riftboundActionPresentations([
    { sequence: 1, type: "shuffled", player: "p2", deck: "runeDeck" },
    { sequence: 2, type: "manual_correction" },
    { sequence: 3, type: "shuffled", player: "p2", deck: "runeDeck" },
  ]);
  expect(
    entries.map(({ eventId, action, cue, player, deck }) => ({
      eventId,
      action,
      cue,
      player,
      deck,
    })),
  ).toEqual([
    { eventId: 1, action: "shuffle", cue: "deck.shuffle", player: "p2", deck: "runeDeck" },
    { eventId: 3, action: "shuffle", cue: "deck.shuffle", player: "p2", deck: "runeDeck" },
  ]);
});

it("retains each accepted departure across re-entry", () => {
  const entries = riftboundActionPresentations([
    { sequence: 1, type: "discarded", card: "same" },
    { sequence: 2, type: "played", card: "same" },
    { sequence: 3, type: "discarded", card: "same" },
    { sequence: 4, type: "killed", card: "same" },
    { sequence: 5, type: "returned", card: "same" },
    { sequence: 6, type: "discarded", card: "same" },
  ]);
  expect(entries.map((entry) => [entry.eventId, entry.cue])).toEqual([
    [1, "card.discard"],
    [2, "card.play"],
    [3, "card.discard"],
    [4, "card.destroy"],
    [5, "card.move"],
    [6, "card.discard"],
  ]);
});

it("keeps stat actions separated by a hit instead of pairing with a later Might change", () => {
  const result = riftboundActionPresentations([
    { sequence: 1, type: "buffed", card: "unit", amount: 1 },
    { sequence: 2, type: "damage", card: "unit", amount: 1 },
    { sequence: 3, type: "mightChanged", card: "unit", amount: 2 },
    { sequence: 4, type: "buffSpent", card: "unit", amount: 1 },
  ]);
  expect(result.map((entry) => [entry.eventId, entry.cue])).toEqual([
    [1, "stat.increase"],
    [2, "combat.hit"],
    [3, "stat.increase"],
  ]);
});

it("folds canonical-first reductions and multi-card trailing Buff observations", () => {
  expect(
    riftboundActionPresentations([
      { sequence: 1, type: "mightChanged", card: "a", amount: -2 },
      { sequence: 2, type: "mightReduced", card: "a", amount: 2 },
      { sequence: 3, type: "buffed", card: "b", amount: 1 },
      { sequence: 4, type: "mightChanged", card: "b", amount: 1 },
      { sequence: 5, type: "mightChanged", card: "c", amount: 1 },
      { sequence: 6, type: "buffed", card: "c", amount: 1 },
    ]).map((entry) => entry.eventId),
  ).toEqual([1, 4, 5]);
});
