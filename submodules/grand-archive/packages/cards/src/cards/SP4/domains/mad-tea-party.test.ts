import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { speedPotion } from "../../RDO/items/speed-potion.ts";
import { nascentBlast } from "../../P24/actions/nascent-blast.ts";
import { madTeaParty } from "./mad-tea-party.ts";
import { it, expect } from "vitest";

/** @covers eaxvvj7hz3-a2 */
it("recovers for either player's ally and ignores an item", () => {
  const { p, q, game, object, pay } = cardScenario(madTeaParty, {
    reserve: 6,
    zones: {
      hand: [nascentBlast, speedPotion, woodlandSquirrels],
      field: [madTeaParty],
      "main-deck": copies(5),
    },
    opponent: { hand: [woodlandSquirrels], "main-deck": copies(5) },
  });
  const hero = p.zone("field")[0]!;
  p.activate(nascentBlast, { reservePayment: pay(3), targets: { "target-1": [hero.objectId] } });
  passEffectsStack(game);
  p.activate(speedPotion, { reservePayment: pay(3) });
  passEffectsStack(game);
  expect(object(hero).damage).toBe(3);
  p.activate(woodlandSquirrels);
  passEffectsStack(game);
  expect(object(hero).damage).toBe(2);
  advanceToMain(game, q.id);
  q.activate(q.cards(woodlandSquirrels, { zone: "hand" })[0]!);
  passEffectsStack(game);
  expect(object(hero).damage).toBe(1);
  expect(object(p.card(madTeaParty)).counters.durability).toBe(6);
});
