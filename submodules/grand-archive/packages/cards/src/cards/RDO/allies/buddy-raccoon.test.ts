import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { lotorTrinket } from "../items/lotor-trinket.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { protectorRaccoon } from "./protector-raccoon.ts";
import { proveClassBonusFastActivation } from "../../../testing/class-bonus-fast-activation.ts";
import { describe, it, expect } from "vitest";
import { buddyRaccoon } from "./buddy-raccoon.ts";

/** @covers VMQsdBX2rx-a1 */
describe("Buddy Raccoon Fast Activation", () => {
  proveClassBonusFastActivation(buddyRaccoon, "none");
});

/** @covers VMQsdBX2rx-a2 */
for (const accept of [true, false])
  it(`may return another friendly Raccoon ally, accept=${accept}`, () => {
    const { game, p, q, object, pay } = cardScenario(buddyRaccoon, {
      reserve: 2,
      zones: { hand: [buddyRaccoon], field: [protectorRaccoon, giantTortoise, lotorTrinket] },
      opponent: { field: [protectorRaccoon] },
    });
    const source = p.card(buddyRaccoon),
      ally = p.card(protectorRaccoon);
    p.activate(source, { reservePayment: pay(2) });
    passEffectsStack(game);
    announceTrigger(
      game,
      [ally],
      [[source], [p.card(giantTortoise)], [p.card(lotorTrinket)], [q.card(protectorRaccoon)]],
    );
    passEffectsStack(game);
    answerDecision(game, "resolve-optional-effect", accept);
    passEffectsStack(game);
    expect(object(ally).zone).toBe(accept ? "hand" : "field");
    expect(object(source).zone).toBe("field");
  });
