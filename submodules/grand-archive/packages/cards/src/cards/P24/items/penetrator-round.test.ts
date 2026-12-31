import { passEffectsStack } from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { aeneanWard } from "../../PRD/actions/aenean-ward.ts";
import { describe, it, expect } from "vitest";
import { penetratorRound } from "./penetrator-round.ts";
import { proveLoadBullet, gunScenario } from "../../../testing/load-bullet.ts";

/** @covers 97n2jnltv5-a2 */
describe("penetratorRound — load into an unloaded Gun", () => {
  proveLoadBullet({ card: penetratorRound, abilityId: "97n2jnltv5-a2", reserveCost: 0 });
});

/** @covers 97n2jnltv5-a3 */
for (const matching of [true, false])
  for (const level of [1, 2, 3])
    it(`makes combat damage unpreventable only with both bonuses, class=${matching}, level=${level}`, () => {
      const { p, q, game, foe, shot, object, attack } = gunScenario(
        penetratorRound,
        penetratorRound,
        "97n2jnltv5-a2",
        { level, matching, opponent: { hand: [aeneanWard, ...copies(1)], "main-deck": copies(4) } },
      );
      p.pass();
      q.activate(aeneanWard, {
        targets: { "target-1": [foe.objectId] },
        reservePayment: [{ kind: "card", cardId: q.card(woodlandSquirrels).objectId }],
      });
      passEffectsStack(game);
      attack();
      game.resolveCombatWithoutRetaliation();
      expect(object(foe).damage).toBe(matching && level >= 2 ? 1 : 0);
      expect(object(shot).zone).toBe("material-deck");
    });
