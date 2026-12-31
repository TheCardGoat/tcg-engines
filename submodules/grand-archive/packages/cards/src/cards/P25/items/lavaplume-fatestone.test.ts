import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { fatestoneOfProgress } from "../../HVN/items/fatestone-of-progress.ts";
import { companionFatestone } from "./companion-fatestone.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { martialGuard } from "../../P24/actions/martial-guard.ts";
import { describe, it, expect } from "vitest";
import { lavaplumeFatestone } from "./lavaplume-fatestone.ts";
import { proveReserveFatestoneTransform } from "../../../testing/reserve-fatestone-transform.ts";

/** @covers 0w5xyjuczy-a3 */
describe("lavaplume-fatestone — reserve transform", () =>
  proveReserveFatestoneTransform(lavaplumeFatestone, "0w5xyjuczy-a3", 4, false));

/** @covers 0w5xyjuczy-a2 */
/** @covers yyj96p4pm3-a1 */
for (const count of [0, 2])
  for (const discard of [true, false])
    it(`counts only the other Fatestones and may exchange a card after transforming, count=${count}, discard=${discard}`, () => {
      const { p, q, game, object, pay } = cardScenario(lavaplumeFatestone, {
        name: "Guo Jia",
        reserve: 13,
        zones: {
          hand: [lavaplumeFatestone, martialGuard, blitzMage],
          field: [companionFatestone, fatestoneOfProgress].slice(0, count),
          "main-deck": copies(6),
        },
        opponent: { field: [companionFatestone] },
      });
      const ally = p.card(lavaplumeFatestone),
        foe = q.zone("field")[0]!,
        top = p.zone("main-deck")[0]!,
        donor = p.card(blitzMage);
      if (count) {
        p.activateAbility(fatestoneOfProgress, "2sn7hlyrkw-a2", { reservePayment: pay(4) });
        passEffectsStack(game);
        expect(object(p.card(fatestoneOfProgress)).face).toBe("transformed");
      }
      p.activate(martialGuard, { reservePayment: pay(2), targets: { "target-1": [foe.objectId] } });
      passEffectsStack(game);
      p.activate(ally, { reservePayment: pay(2) });
      passEffectsStack(game);
      announceTrigger(game, [foe], [[q.card(companionFatestone)]]);
      passEffectsStack(game);
      expect(object(foe).damage).toBe(count);
      p.activateAbility(ally, "0w5xyjuczy-a3", { reservePayment: pay(4) });
      passEffectsStack(game);
      expect(object(ally).face).toBe("transformed");
      p.declareAttack(ally, foe);
      passEffectsStack(game);
      answerDecision(game, "resolve-optional-effect", discard);
      if (discard) answerDecision(game, "resolve-effect-choice", [donor.objectId]);
      passEffectsStack(game);
      expect(object(donor).zone).toBe(discard ? "graveyard" : "hand");
      expect(object(top).zone).toBe(discard ? "hand" : "main-deck");
      game.resolveCombatWithoutRetaliation();
    });
