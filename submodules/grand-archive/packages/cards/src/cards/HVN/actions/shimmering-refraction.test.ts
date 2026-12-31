import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { enableAllTestElements } from "../../../testing/class-bonus-test-champion.ts";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { answerDecision, currentDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { flowerbud } from "../tokens/flowerbud.ts";
import { diaoChanEnchantress } from "../champions/diao-chan-enchantress.ts";
import { describe, it, expect } from "vitest";
import { shimmeringRefraction } from "./shimmering-refraction.ts";
import { provePhantasiaCountDamage } from "../../../testing/phantasia-count-damage.ts";

/** @covers 1k2jb8mau1-a1 */
describe("shimmeringRefraction damage", () => {
  provePhantasiaCountDamage({ card: shimmeringRefraction, cost: 2, base: 0, championOnly: false });
});

/** @covers 1k2jb8mau1-a2 */
for (const fromMemory of [true, false])
  for (const bonus of [true, false])
    it(`draws into memory only when activated there with Diao Chan Bonus, originMemory=${fromMemory}, bonus=${bonus}`, () => {
      const name = bonus ? "Diao Chan" : "Other";
      const starter = lineageTestChampion(name, 0),
        active = enableAllTestElements(lineageTestChampion(name, 2));
      const setup = entryConditionResponse("shimmering-glimmer", {
        kind: "add-counter",
        subject: { kind: "champion", player: "controller" },
        counter: { named: "glimmer" },
        amount: 2,
      });
      const { game, p, q, object, pay } = cardScenario(shimmeringRefraction, {
        firstPlayer: fromMemory ? "playerTwo" : "playerOne",
        champion: starter,
        lineage: [diaoChanEnchantress, active],
        reserve: 2,
        zones: {
          field: [flowerbud],
          hand: [setup, ...(fromMemory ? [] : [shimmeringRefraction])],
          memory: fromMemory ? [shimmeringRefraction] : [],
          "main-deck": [giantTortoise],
        },
      });
      const target = q.zone("field")[0]!,
        draw = p.zone("main-deck")[0]!;
      const targets = { "target-1": [target.objectId] };
      if (fromMemory) {
        q.pass();
        p.activate(setup);
        passEffectsStack(game);
        q.pass();
        p.activateAbility(p.card(diaoChanEnchantress, { zone: "inner-lineage" }), "00xbh8oc00-a2");
        passEffectsStack(game);
        if (currentDecision(game)?.kind === "resolve-effect-choice")
          answerDecision(game, "resolve-effect-choice", [p.card(shimmeringRefraction).objectId]);
        answerDecision(game, "announce-effect-activation", { targets });
      } else p.activate(shimmeringRefraction, { targets, reservePayment: pay(2) });
      passEffectsStack(game);
      expect(object(target).damage).toBe(1);
      expect(object(draw).zone).toBe(bonus && fromMemory ? "memory" : "main-deck");
    });
