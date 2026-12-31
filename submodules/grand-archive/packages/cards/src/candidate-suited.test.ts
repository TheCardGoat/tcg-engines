import { it, expect } from "vitest";
import { passEffectsStack, advanceToMain } from "./testing/decisions.ts";
import { cardScenario, copies } from "./testing/card-scenario.ts";
import { entryConditionResponse } from "./testing/entry-condition-response.ts";
import {
  blitzMage,
  fiveOfClubs,
  giantTortoise,
  idyllQuarter,
  shamrockForest,
  threeOfClubs,
  threeOfHearts,
  trefleQueenOfClubs,
  trefoilTower,
  woodlandSquirrels,
} from "./testing/review-set.ts";

for (const next of [trefoilTower, threeOfClubs, idyllQuarter]) {
  it(`Shamrock Forest counts distinct Suited costs and charges durability only on a successful search, top=${next.slug}`, () => {
    const { game, p, q, object, activateFor } = cardScenario(shamrockForest, {
      reserve: 5,
      zones: {
        field: [threeOfClubs, threeOfHearts, fiveOfClubs, blitzMage],
        hand: [shamrockForest],
        "main-deck": [next, ...copies(5)],
      },
      opponent: { field: [trefoilTower], "main-deck": copies(6) },
    });
    activateFor(shamrockForest, 4);
    passEffectsStack(game);
    const forest = p.card(shamrockForest);
    advanceToMain(game, q.id);
    const hit = next !== idyllQuarter;
    expect(object(forest).counters.durability).toBe(hit ? 4 : 6);
    expect(p.cards(next, { zone: "hand" })).toHaveLength(hit ? 1 : 0);
  });
}
it("Trefle's alternate price accepts two Suited domains totaling ten and grants entry counters only this turn", () => {
  const { p, q, game, object, pay, activateFor } = cardScenario(trefleQueenOfClubs, {
    reserve: 5,
    zones: {
      hand: [trefleQueenOfClubs],
      graveyard: [trefoilTower, shamrockForest, ...copies(7, blitzMage)],
      "main-deck": [giantTortoise, trefoilTower, threeOfClubs, threeOfHearts, ...copies(8)],
    },
    opponent: { "main-deck": copies(6) },
  });
  const forest = p.card(shamrockForest),
    tower = p.card(trefoilTower, { zone: "graveyard" }),
    queen = p.card(trefleQueenOfClubs);
  const payment = { costOptionIndex: 1, costSelections: [[forest.objectId, tower.objectId]] };
  const before = game.state;
  for (const ids of [[tower.objectId], [forest.objectId, p.cards(blitzMage)[0]!.objectId]]) {
    expect(() => p.activate(queen, { costOptionIndex: 1, costSelections: [ids] })).toThrow();
    expect(game.state).toEqual(before);
  }
  expect(
    p
      .legalCommands()
      .some(
        ({ command: c }) =>
          c.move === "activate-card" && c.cardId === queen.objectId && c.costOptionIndex === 1,
      ),
  ).toBe(true);
  p.activate(queen, payment);
  passEffectsStack(game);
  expect(object(tower).zone).toBe("banishment");
  expect(object(forest).zone).toBe("banishment");
  expect(object(queen).counters.buff ?? 0).toBe(0);
  expect(p.cards(threeOfClubs, { zone: "hand" })).toHaveLength(1);
  p.activate(p.cards(woodlandSquirrels, { zone: "hand" })[0]!);
  passEffectsStack(game);
  expect(object(p.card(woodlandSquirrels, { zone: "field" })).counters.buff ?? 0).toBe(0);
  activateFor(threeOfClubs, 3);
  passEffectsStack(game);
  expect(object(p.card(threeOfClubs)).counters.buff).toBe(2);
  advanceToMain(game, p.id, game.state.turn.number);
  p.activate(threeOfHearts, { reservePayment: pay(3) });
  passEffectsStack(game);
  expect(object(p.card(threeOfHearts)).counters.buff ?? 0).toBe(0);
  expect(q.zone("field")).toHaveLength(1);
});

for (const state of ["ordinary", "distant", "buffed"]) {
  it(`Three of Clubs uses the status at resolution and permits Cardistry once, ${state}`, () => {
    const subject = {
      kind: "each",
      collection: { zones: ["field"], filter: { kind: "type", oneOf: ["ALLY"] } },
    } as const;
    const enhance = entryConditionResponse(
      "enhance-" + state,
      state === "distant"
        ? { kind: "set-object-state", state: "distant", subject, value: true }
        : { kind: "add-counter", subject, counter: "buff", amount: 1 },
    );
    const { p, q, game, object, pay } = cardScenario(threeOfClubs, {
      reserve: 5,
      zones: {
        field: [threeOfClubs],
        hand: [enhance],
      },
    });
    const ally = p.card(threeOfClubs),
      hero = q.zone("field")[0]!;
    p.activateAbility(ally, "lKPOHDtttV-a2", { reservePayment: pay(2) });
    if (state !== "ordinary") p.activate(enhance);
    passEffectsStack(game);
    expect(() => p.activateAbility(ally, "lKPOHDtttV-a2", { reservePayment: pay(2) })).toThrow();
    p.declareAttack(ally, hero);
    game.resolveCombatWithoutRetaliation();
    expect(object(hero).damage).toBe(state === "ordinary" ? 3 : state === "distant" ? 7 : 6);
  });
}
