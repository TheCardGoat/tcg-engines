import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { nascentBlast } from "../../P24/actions/nascent-blast.ts";
import { revitalizerXUltra } from "./revitalizer-x-ultra.ts";
import { it, expect } from "vitest";

/** @covers GKeIgWKSUi-a1 */
it("recovers one, two, then three with the final sacrifice and memory draw", () => {
  const { game, p, object, pay } = cardScenario(revitalizerXUltra, {
    reserve: 6,
    zones: { field: [revitalizerXUltra], hand: copies(2, nascentBlast), "main-deck": copies(6) },
    opponent: { "main-deck": copies(6) },
  });
  const item = p.card(revitalizerXUltra),
    hero = p.zone("field")[0]!;
  for (const blast of p.cards(nascentBlast)) {
    p.activate(blast, { reservePayment: pay(3), targets: { "target-1": [hero.objectId] } });
    passEffectsStack(game);
  }
  expect(object(hero).damage).toBe(6);
  for (const n of [1, 2, 3]) {
    if (n > 1) advanceToMain(game, p.id, game.state.turn.number);
    const top = p.zone("main-deck")[0]!;
    p.activateAbility(item, "GKeIgWKSUi-a1");
    expect(game.state.stack.at(-1)?.selectedModeIds).toEqual([`cascade-${n}`]);
    expect(object(item).zone).toBe("field");
    passEffectsStack(game);
    expect(object(hero).damage).toBe([6, 5, 3, 0][n]);
    expect(object(top).zone).toBe(n === 3 ? "memory" : "main-deck");
    expect(object(item).zone).toBe(n === 3 ? "graveyard" : "field");
  }
});
