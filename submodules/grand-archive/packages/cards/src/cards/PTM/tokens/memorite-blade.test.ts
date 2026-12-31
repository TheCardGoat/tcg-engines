import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { nascentBlast } from "../../P24/actions/nascent-blast.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { memoriteBlade } from "./memorite-blade.ts";
import { it, expect } from "vitest";

/** @covers nZFkDcvpaY-a1 */
it("gets its permanent power increase once on a controlled Spell activation", () => {
  const { game, p, q, object, stat, pay } = cardScenario(memoriteBlade, {
    reserve: 10,
    zones: {
      field: [memoriteBlade],
      hand: [giantTortoise, nascentBlast, nascentBlast],
      "main-deck": copies(3),
    },
    opponent: { field: [memoriteBlade], "main-deck": copies(3) },
  });
  const blade = p.card(memoriteBlade),
    foe = q.card(memoriteBlade);
  expect(stat(blade, "power")).toBe(0);
  p.activate(giantTortoise, { reservePayment: pay(4) });
  passEffectsStack(game);
  expect(stat(blade, "power")).toBe(0);
  for (const card of p.cards(nascentBlast)) {
    p.activate(card, {
      reservePayment: pay(3),
      targets: { "target-1": [q.zone("field")[0]!.objectId] },
    });
    passEffectsStack(game);
    expect(object(blade).zone).toBe("field");
    expect(stat(blade, "power")).toBe(1);
    expect(stat(foe, "power")).toBe(0);
  }
  advanceToMain(game, q.id);
  expect(stat(blade, "power")).toBe(1);
});
