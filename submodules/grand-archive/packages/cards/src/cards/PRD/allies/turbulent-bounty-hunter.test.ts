import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { galesMare } from "../../RDO/allies/gales-mare.ts";
import { nascentBlast } from "../../P24/actions/nascent-blast.ts";
import { turbulentBountyHunter } from "./turbulent-bounty-hunter.ts";
import { it, expect } from "vitest";

/** @covers h7c79xRobA-a1 */
for (const matching of [true, false])
  for (const hit of ["same", "other", "prior", "none", "lethal"])
    it(`requires damage by this Hunter to the dying ally this turn, class=${matching}, attack=${hit}`, () => {
      const { p, q, game, object, pay } = cardScenario(turbulentBountyHunter, {
        matching,
        reserve: 3,
        zones: { field: [turbulentBountyHunter], hand: [nascentBlast], "main-deck": copies(3) },
        opponent: { field: [galesMare, giantTortoise, blitzMage], "main-deck": copies(3) },
      });
      const hunter = p.card(turbulentBountyHunter),
        victim = q.card(hit === "lethal" ? blitzMage : galesMare);
      if (hit !== "none") {
        const target = hit === "other" ? q.card(giantTortoise) : victim;
        p.declareAttack(hunter, target);
        game.resolveCombatWithoutRetaliation();
        if (hit !== "lethal") expect(game.markedDamage(target.objectId)).toBe(1);
      }
      if (hit === "prior") advanceToMain(game, p.id, game.state.turn.number);
      if (hit !== "lethal") {
        expect(object(hunter).counters.buff ?? 0).toBe(0);
        p.activate(nascentBlast, {
          targets: { "target-1": [victim.objectId] },
          reservePayment: pay(3),
        });
        passEffectsStack(game);
      }
      expect(object(victim).zone).toBe("graveyard");
      expect(object(hunter).counters.buff ?? 0).toBe(
        matching && ["same", "lethal"].includes(hit) ? 1 : 0,
      );
    });
