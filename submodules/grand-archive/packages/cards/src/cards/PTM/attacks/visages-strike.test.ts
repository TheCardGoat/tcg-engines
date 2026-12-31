import { omenScenario } from "../../../testing/omen-scenario.ts";
import { passEffectsStack, declareResolvedAttack } from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { visagesStrike } from "./visages-strike.ts";
import { it, expect } from "vitest";

/** @covers UdYcJGrJt5-a1 */
for (const bonus of [true, false])
  for (const n of [0, 2, 3])
    it(`becomes an omen after a hit with at most two prior omens, Ciel=${bonus}, omens=${n}`, () => {
      const { game, p, object, pay, hero, foe } = omenScenario(
        visagesStrike,
        copies(n, giantTortoise),
        {
          name: bonus ? "Ciel" : "Other",
          reserve: 2,
          zones: { hand: [visagesStrike] },
          opponent: { banishment: [giantTortoise] },
        },
      );
      const source = p.card(visagesStrike);
      p.activate(source, { attackAttackerId: hero.objectId, reservePayment: pay(2) });
      passEffectsStack(game);
      declareResolvedAttack(game, hero.objectId, foe.objectId, "resolve Visage's Strike");
      game.resolveCombatWithoutRetaliation();
      const omen = bonus && n <= 2;
      expect(object(foe).damage).toBe(2);
      expect(object(source).zone).toBe(omen ? "banishment" : "graveyard");
      expect(object(source).counters.omen ?? 0).toBe(Number(omen));
    });
