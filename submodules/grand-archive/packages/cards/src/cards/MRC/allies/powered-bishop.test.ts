import { describe, expect, it } from "vitest";
import { proveAllyCombatStats } from "../../../testing/ally-combat-stats.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { proveDeathPowercell } from "../../../testing/death-powercell.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { whirlwindThreads } from "../../HVN/actions/whirlwind-threads.ts";
import { powercell } from "../tokens/powercell.ts";
import { poweredBishop } from "./powered-bishop.ts";

/** @covers uesdu6o6ea-a2 */
describe("powered-bishop death Powercell", () =>
  proveDeathPowercell(poweredBishop, "uesdu6o6ea-a2"));

/** @covers uesdu6o6ea-a1 */
for (const memory of [2, 3, 4, 5])
  it(`checks Memory 4 again after paying reserve and after recollection, initial=${memory}`, () => {
    const { game, p, stat, pay } = cardScenario(poweredBishop, {
      reserve: 1,
      zones: {
        field: [poweredBishop],
        memory: copies(memory),
        hand: [whirlwindThreads],
        "main-deck": copies(3),
      },
      opponent: { memory: copies(5), "main-deck": copies(3) },
    });
    const bishop = p.card(poweredBishop);
    expect(stat(bishop, "power")).toBe(memory >= 4 ? 2 : 1);
    p.activate(whirlwindThreads, { reservePayment: pay(1) });
    passEffectsStack(game);
    expect(stat(bishop, "power")).toBe(memory >= 3 ? 2 : 1);
    advanceToMain(game, p.id, game.state.turn.number);
    expect(stat(bishop, "power")).toBe(1);
  });

describe("Powered Bishop counts only memory at the four-card boundary", () => {
  for (const memory of [0, 3, 4, 5])
    proveAllyCombatStats({
      card: poweredBishop,
      definitions: [powercell],
      power: memory >= 4 ? 2 : 1,
      life: 3,
      memory,
      hand: 5 - memory,
    });
});
