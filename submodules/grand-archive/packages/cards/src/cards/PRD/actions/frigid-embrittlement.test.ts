import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { productionCrawldroid } from "../allies/production-crawldroid.ts";
import { secondWind } from "../../DOA/actions/second-wind.ts";
import { frigidEmbrittlement } from "./frigid-embrittlement.ts";
import { it, expect } from "vitest";

/** @covers TTKicbMVMU-a1 */
for (const machine of [true, false])
  for (const wake of [true, false])
    it(`requires a rested unit at declaration and resolution, Automaton=${machine}, wakes=${wake}`, () => {
      const { p, q, game, object, pay } = cardScenario(frigidEmbrittlement, {
        reserve: 5,
        zones: {
          hand: [frigidEmbrittlement, secondWind],
          field: [giantTortoise, productionCrawldroid],
        },
      });
      const unit = p.card(machine ? productionCrawldroid : giantTortoise),
        foe = q.zone("field")[0]!,
        targets = { "target-1": [unit.objectId] };
      const cast = () => p.activate(frigidEmbrittlement, { reservePayment: pay(2), targets });
      expect(() => cast()).toThrow();
      p.declareAttack(unit, foe);
      game.resolveCombatWithoutRetaliation();
      expect(object(unit).states.has("rested")).toBe(true);
      cast();
      if (wake) p.activate(secondWind, { targets, reservePayment: pay(3) });
      passEffectsStack(game);
      expect(object(unit).zone).toBe(machine && !wake ? "graveyard" : "field");
      const hits = game.state.eventHistory.filter(
        (e) => e.type === "damage-marked" && e.objectId === unit.objectId,
      );
      expect(hits).toHaveLength(wake ? 0 : 1);
      if (!wake) expect(hits[0]).toMatchObject({ amount: machine ? 4 : 2 });
    });
