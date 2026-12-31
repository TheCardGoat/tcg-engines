import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { astralShard } from "../../DTR/tokens/astral-shard.ts";
import { explosiveFractal } from "../../ALC/phantasias/explosive-fractal.ts";
import { describe, it, expect } from "vitest";
import { proveClassBonusActivationDiscount } from "../../../testing/class-bonus-activation-discount.ts";
import { redirectFlow } from "./redirect-flow.ts";

/** @covers a6h0rcs8sw-a1 */
describe("Redirect Flow — Class Bonus activation discount", () => {
  proveClassBonusActivationDiscount({
    card: redirectFlow,
    discount: 2,
    preparation: "stack-trigger",
  });
});

/** @covers a6h0rcs8sw-a2 */
for (const branch of ["change", "keep", "card", "activated"])
  it(`redirects only a trigger to another legal target, ${branch}`, () => {
    const { game, p, q, object, activateFor, pay } = cardScenario(redirectFlow, {
      reserve: 6,
      zones: {
        hand: [redirectFlow, explosiveFractal],
        field: [astralShard],
        memory: copies(1),
        "main-deck": copies(5),
      },
    });
    const hero = p.zone("field")[0]!,
      foe = q.zone("field")[0]!;
    if (branch === "activated") p.activateAbility(p.card(astralShard), "eP07Xxscuq-a1");
    else p.activate(explosiveFractal, { reservePayment: pay(3) });
    if (branch === "card" || branch === "activated") {
      const before = game.state,
        stack = before.stack.at(-1)!;
      expect(() =>
        p.activate(redirectFlow, {
          reservePayment: pay(2),
          targets: { "target-trigger": [stack.id] },
        }),
      ).toThrow();
      expect(game.state).toEqual(before);
      return;
    }
    passEffectsStack(game);
    announceTrigger(game, [foe]);
    const trigger = game.state.stack.at(-1)!;
    expect(trigger.kind).toBe("triggered-ability");
    activateFor(redirectFlow, 2, { targets: { "target-trigger": [trigger.id] } });
    passEffectsStack(game);
    answerDecision(game, "resolve-optional-effect", branch === "change");
    if (branch === "change") {
      const redirect = (objectId: string) =>
        answerDecision(game, "retarget-stack-item", { targets: { "target-1": [objectId] } });
      expect(() => redirect(p.card(explosiveFractal).objectId)).toThrow();
      redirect(hero.objectId);
    }
    passEffectsStack(game);
    expect(object(hero).damage).toBe(branch === "change" ? 2 : 0);
    expect(object(foe).damage).toBe(branch === "change" ? 0 : 2);
  });
