import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { speedPotion } from "../../RDO/items/speed-potion.ts";
import { potionInfusionSeal } from "./potion-infusion-seal.ts";
import { it, expect } from "vitest";

/** @covers om2ry208kk-a1 */
for (const payTax of [true, false])
  it(`targets a card activation after the Potion is sacrificed, pay=${payTax}`, () => {
    const { p, game, object, pay } = cardScenario(potionInfusionSeal, {
      reserve: 7,
      zones: { hand: [potionInfusionSeal, blitzMage], field: [speedPotion] },
    });
    const potion = p.card(speedPotion),
      ally = p.card(blitzMage);
    p.activate(potionInfusionSeal, {
      reservePayment: pay(2),
      targets: { "target-1": [potion.objectId] },
    });
    passEffectsStack(game);
    expect(object(potion).states.has("rested")).toBe(true);
    p.activate(ally, { reservePayment: pay(3) });
    const activation = game.state.stack.at(-1)!;
    p.activateAbility(potion, "0Z1r8GC8a8-a3");
    const target = (id: string) =>
      answerDecision(game, "announce-triggered-ability", {
        targets: { "target-stack-item": [id] },
      });
    expect(() => target(game.state.stack.at(-1)!.id)).toThrow();
    target(activation.id);
    passEffectsStack(game);
    expect(() =>
      answerDecision(game, "resolve-effect-payment", { reservePayment: pay(1) }),
    ).toThrow();
    answerDecision(game, "resolve-effect-payment", payTax ? { reservePayment: pay(2) } : false);
    passEffectsStack(game);
    expect(object(potion).zone).toBe("graveyard");
    expect(object(ally).zone).toBe(payTax ? "field" : "graveyard");
    expect(p.zone("memory")).toHaveLength(payTax ? 7 : 5);
  });
