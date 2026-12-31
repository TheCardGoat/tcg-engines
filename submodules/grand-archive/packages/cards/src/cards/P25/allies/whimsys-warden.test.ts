import { omenScenario } from "../../../testing/omen-scenario.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { whimsysWarden } from "./whimsys-warden.ts";
import { it, expect } from "vitest";

/** @covers cworak5y4y-a2 */
for (const marked of [false, true])
  for (const n of [1, 2, 3])
    it(`checks the controller's omen count, marked=${marked}, banished=${n}`, () => {
      const { game, p, object, stat, foe } = omenScenario(whimsysWarden, copies(n, giantTortoise), {
        marked,
        zones: { field: [whimsysWarden] },
        opponent: { banishment: [giantTortoise] },
      });
      const warden = p.card(whimsysWarden),
        expected = marked && n >= 2 ? 3 : 1;
      expect(stat(warden, "power")).toBe(expected);
      p.declareAttack(warden, foe);
      game.resolveCombatWithoutRetaliation();
      expect(object(foe).damage).toBe(expected);
    });
