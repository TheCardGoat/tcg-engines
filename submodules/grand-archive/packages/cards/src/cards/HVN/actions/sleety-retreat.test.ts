import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { waterBarrier } from "../../DOA/actions/water-barrier.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { imperialRifleman } from "../../P24/allies/imperial-rifleman.ts";
import { sleetyRetreat } from "./sleety-retreat.ts";
import { it, expect } from "vitest";

/** @covers j9fkuzgg9i-a1 */
for (const water of [3, 4, 5])
  for (const branch of ["defending", "pay", "other Ranger"])
    it(`uses the Deluge price and offers two reserve only for the defending Ranger, ${branch}, water=${water}`, () => {
      const { game, p, q, object, activateFor, pay } = cardScenario(sleetyRetreat, {
        reserve: 3,
        zones: {
          field: [giantTortoise, imperialRifleman],
          hand: [sleetyRetreat],
          graveyard: [...copies(water, waterBarrier), blitzMage],
        },
        opponent: {
          field: [imperialRifleman],
          hand: copies(3),
          graveyard: copies(5, waterBarrier),
        },
      });
      const attacker = p.card(giantTortoise),
        defender = q.card(imperialRifleman),
        chosen = branch === "other Ranger" ? p.card(imperialRifleman) : defender;
      p.declareAttack(attacker, defender);
      const cost = water >= 4 ? 0 : 2;
      const before = game.state;
      expect(() =>
        p.activate(sleetyRetreat, {
          reservePayment: pay(cost),
          targets: { "target-ranger-unit": [attacker.objectId] },
        }),
      ).toThrow();
      expect(game.state).toEqual(before);
      activateFor(sleetyRetreat, cost, { targets: { "target-ranger-unit": [chosen.objectId] } });
      passEffectsStack(game);
      expect(object(chosen).states.has("distant")).toBe(true);
      if (branch !== "other Ranger") {
        expect(game.state.decision).toMatchObject({
          kind: "resolve-effect-payment",
          playerId: q.id,
        });
        const payment = q
          .zone("hand")
          .slice(0, 2)
          .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
        const state = game.state;
        expect(() =>
          answerDecision(game, "resolve-effect-payment", { reservePayment: payment.slice(1) }),
        ).toThrow();
        expect(game.state).toEqual(state);
        answerDecision(
          game,
          "resolve-effect-payment",
          branch === "pay" ? { reservePayment: payment } : false,
        );
        passEffectsStack(game);
      }
      expect(game.state.decision).toBeNull();
      expect(q.zone("memory")).toHaveLength(branch === "pay" ? 2 : 0);
      expect(Boolean(game.state.combat)).toBe(branch !== "defending");
      if (game.state.combat) game.resolveCombatWithoutRetaliation();
      expect(game.markedDamage(defender.objectId)).toBe(branch === "defending" ? 0 : 1);
    });
