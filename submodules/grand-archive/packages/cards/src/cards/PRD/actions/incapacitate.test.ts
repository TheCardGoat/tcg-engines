import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { flickeringCinder } from "../../DTR/actions/flickering-cinder.ts";
import { describe, it, expect } from "vitest";
import { proveClassBonusActivationDiscount } from "../../../testing/class-bonus-activation-discount.ts";
import { incapacitate } from "./incapacitate.ts";

/** @covers szene5o32m-a1 */
describe("Incapacitate — Class Bonus activation discount", () => {
  proveClassBonusActivationDiscount({
    card: incapacitate,
    discount: 2,
    preparation: "stack-action",
  });
});

/** @covers szene5o32m-a2 */
for (const action of [false, true])
  it(`negates only Action card activations, action=${action}`, () => {
    const { game, p, q, object, pay } = cardScenario(incapacitate, {
      reserve: 2,
      firstPlayer: "playerTwo",
      zones: { hand: [incapacitate] },
      opponent: { hand: [action ? flickeringCinder : giantTortoise, ...copies(4)] },
    });
    const hero = p.zone("field")[0]!,
      target = q.card(action ? flickeringCinder : giantTortoise);
    q.activate(target, {
      reservePayment: q
        .cards(woodlandSquirrels)
        .slice(0, action ? 1 : 4)
        .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
      ...(action ? { targets: { "target-1": [hero.objectId] } } : {}),
    });
    const activation = game.state.stack.at(-1)!;
    q.pass();
    const cast = () =>
      p.activate(incapacitate, {
        reservePayment: pay(2),
        targets: { "target-stack-item": [activation.id] },
      });
    if (!action) expect(cast).toThrow();
    else cast();
    passEffectsStack(game);
    expect(object(target).zone).toBe(action ? "graveyard" : "field");
    expect(object(hero).damage).toBe(0);
    expect(
      game.state.eventHistory.some(
        (event) => event.type === "stack-item-negated" && event.item.id === activation.id,
      ),
    ).toBe(action);
  });
