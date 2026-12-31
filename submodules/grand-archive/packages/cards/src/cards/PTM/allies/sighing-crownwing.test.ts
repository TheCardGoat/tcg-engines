import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { passEffectsStack, advanceCombatToTrigger } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { trainingSession } from "../../DOA/actions/training-session.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { galesMare } from "../../RDO/allies/gales-mare.ts";
import { greenSlime } from "../../FTC/allies/green-slime.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { sighingCrownwing } from "./sighing-crownwing.ts";
import { proveClassBonusStealth } from "../../../testing/class-bonus-stealth.ts";

/** @covers CfU2EmuKwY-a2 */
describe("sighingCrownwing — Class Bonus Stealth", () => {
  proveClassBonusStealth(sighingCrownwing);
});

/** @covers CfU2EmuKwY-a3 */
for (const matching of [true, false])
  for (const animal of [true, false])
    it(`buffs a controlled unbuffed Animal or Beast at attack announcement, class=${matching}, animal=${animal}`, () => {
      const { p, q, game, object, pay } = cardScenario(sighingCrownwing, {
        matching,
        reserve: 2,
        zones: {
          field: [sighingCrownwing, greenSlime, giantTortoise, galesMare, blitzMage],
          hand: [trainingSession],
        },
        opponent: { field: [giantTortoise] },
      });
      const already = p.card(galesMare),
        target = animal ? p.card(giantTortoise) : p.card(greenSlime);
      p.activate(trainingSession, {
        targets: { "target-1": [already.objectId] },
        reservePayment: pay(2),
      });
      passEffectsStack(game);
      p.declareAttack(sighingCrownwing, q.card(giantTortoise));
      advanceCombatToTrigger(game, "CfU2EmuKwY-a3");
      if (matching) {
        announceTrigger(
          game,
          [target],
          [[already], [q.card(giantTortoise)], [p.card(blitzMage)], []],
        );
        expect(object(target).counters.buff ?? 0).toBe(0);
        game.resolveCombatWithoutRetaliation();
      }
      expect(game.state.decision).toBeNull();
      expect(object(already).counters.buff).toBe(1);
      expect(object(target).counters.buff ?? 0).toBe(matching ? 1 : 0);
    });
