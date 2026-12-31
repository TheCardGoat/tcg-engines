import { powercellScenario } from "../../../testing/powercell-scenario.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { describe, it, expect } from "vitest";
import { poweredArmsmaster } from "./powered-armsmaster.ts";
import { proveRangedAlly } from "../../../testing/ranged-ally.ts";
import { proveDeathPowercell } from "../../../testing/death-powercell.ts";

/** @covers fpvw2ifz1n-a1 */
describe("Powered Armsmaster Ranged", () => {
  proveRangedAlly({ card: poweredArmsmaster, power: 1, ranged: 3, classBonus: false });
});

/** @covers fpvw2ifz1n-a3 */
describe("powered-armsmaster death Powercell", () =>
  proveDeathPowercell(poweredArmsmaster, "fpvw2ifz1n-a3"));

/** @covers fpvw2ifz1n-a2 */
for (const matching of [true, false])
  it(`becomes distant after sacrificing a Powercell and adds Ranged only with Class Bonus, matching=${matching}`, () => {
    const { game, p, q, object, source, generate, spend } = powercellScenario(poweredArmsmaster, {
      matching,
    });
    generate();
    expect(object(source).states.has("distant")).toBe(false);
    spend();
    passEffectsStack(game);
    expect(object(source).states.has("distant")).toBe(matching);
    const foe = q.zone("field")[0]!;
    p.declareAttack(source, foe);
    game.resolveCombatWithoutRetaliation();
    expect(object(foe).damage).toBe(matching ? 4 : 1);
    advanceToMain(game, q.id);
    expect(object(source).states.has("distant")).toBe(false);
  });
