import { powercell } from "../../MRC/tokens/powercell.ts";
import { attackScenario } from "../../../testing/attack-scenario.ts";
import { reclaim } from "../../DOA/actions/reclaim.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { harvesterMkIi } from "../../MRC/allies/harvester-mk-ii.ts";
import { overchargedDroid } from "../../PRD/allies/overcharged-droid.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { goldenKnight } from "../allies/golden-knight.ts";
import { describe, it, expect } from "vitest";
import { bishopsCross } from "./bishops-cross.ts";
import { proveCommandAttack } from "../../../testing/command-attack.ts";

/** @covers lsKJCCuFJV-a1 */
describe("Bishop's Cross — Command", () => {
  proveCommandAttack({ card: bishopsCross });
});

/** @covers lsKJCCuFJV-a2 */
for (const target of [blitzMage, overchargedDroid, harvesterMkIi, giantTortoise])
  it(`draws for a kill only when the last life stat was odd, ${target.slug}`, () => {
    const { game, p, q, attack, object } = attackScenario(bishopsCross, 2, {
      definitions: [powercell],
      zones: { field: [goldenKnight], "main-deck": [reclaim] },
      opponent: { field: [target] },
    });
    const victim = q.card(target);
    attack(victim, p.card(goldenKnight));
    game.resolveCombatWithoutRetaliation();
    expect(object(victim).zone).toBe(target === giantTortoise ? "field" : "graveyard");
    expect(p.zone("hand")).toHaveLength(
      target === blitzMage || target === overchargedDroid ? 1 : 0,
    );
  });
