import { expectAgilityThree } from "../../../testing/entry-agility.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { powercell } from "../tokens/powercell.ts";
import { chargedAssailant } from "./charged-assailant.ts";
import { it } from "vitest";

/** @covers ffy4dwavco-a1 */
for (const matching of [true, false])
  for (const cell of [true, false])
    it(`checks the controller and class before granting Agility, class=${matching}, Powercell=${cell}`, () => {
      const { game, p, pay } = cardScenario(chargedAssailant, {
        reserve: 3,
        matching,
        zones: { field: cell ? [powercell] : [], hand: [chargedAssailant] },
        opponent: { field: [powercell] },
      });
      p.activate(chargedAssailant, { reservePayment: pay(3) });
      passEffectsStack(game);
      expectAgilityThree(game, matching && cell);
    });
