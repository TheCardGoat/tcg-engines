import { resolveEntryTop } from "../../../testing/imbued-entry.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { wildheartHymn } from "./wildheart-hymn.ts";
import { it, expect } from "vitest";

/** @covers f05n4ulo84-a1 */
it("adds a separate trigger for each new Animal we control only during the turn", () => {
  const { game, p, q, object, pay } = cardScenario(wildheartHymn, {
    zones: {
      field: [giantTortoise],
      hand: [wildheartHymn, blitzMage, ...copies(8)],
      "main-deck": copies(6),
    },
    opponent: { field: [giantTortoise], "main-deck": copies(5) },
  });
  const old = p.card(giantTortoise),
    animals = p.cards(woodlandSquirrels, { zone: "hand" });
  p.activate(wildheartHymn, { reservePayment: pay(2) });
  passEffectsStack(game);
  for (const animal of animals.slice(0, 2)) {
    p.activate(animal);
    resolveEntryTop(game);
    expect(object(animal).counters.buff ?? 0).toBe(0);
    expect(game.state.stack.at(-1)?.kind).toBe("triggered-ability");
    passEffectsStack(game);
    expect(object(animal).counters.buff).toBe(1);
  }
  p.activate(blitzMage, { reservePayment: pay(3) });
  passEffectsStack(game);
  for (const ref of [p.card(blitzMage), old, q.card(giantTortoise)])
    expect(object(ref).counters.buff ?? 0).toBe(0);
  advanceToMain(game, p.id, game.state.turn.number);
  const later = animals[2]!;
  p.activate(later);
  passEffectsStack(game);
  expect(object(later).counters.buff ?? 0).toBe(0);
  expect(object(animals[0]!).counters.buff).toBe(1);
});
