import { advanceToPhase, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { nascentBlast } from "../../P24/actions/nascent-blast.ts";
import { protoKeyCrest } from "./proto-key-crest.ts";
import { it, expect } from "vitest";

/** @covers k5wrAxBbF9-a1 */
it("returns to the material deck and recovers three on the third friendly charge", () => {
  const { game, p, object, pay } = cardScenario(protoKeyCrest, {
    reserve: 3,
    zones: { field: [protoKeyCrest], hand: [nascentBlast], "main-deck": copies(6) },
    opponent: { "main-deck": copies(6) },
  });
  const hero = p.zone("field")[0]!,
    source = p.card(protoKeyCrest);
  p.activate(nascentBlast, { targets: { "target-1": [hero.objectId] }, reservePayment: pay(3) });
  passEffectsStack(game);
  for (const charge of [1, 2, 3]) {
    advanceToPhase(game, p.id, "recollection", game.state.turn.number);
    expect(object(source).counters["named:charge"]).toBe(charge);
    expect(object(hero).damage).toBe(3);
    passEffectsStack(game);
    expect(object(source).zone).toBe(charge === 3 ? "material-deck" : "field");
    expect(object(hero).damage).toBe(charge === 3 ? 0 : 3);
  }
  expect(object(source).counters["named:charge"] ?? 0).toBe(0);
});
