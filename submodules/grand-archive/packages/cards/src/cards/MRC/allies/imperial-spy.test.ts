import { cardScenario } from "../../../testing/card-scenario.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { galesMare } from "../../RDO/allies/gales-mare.ts";
import { describe, it, expect } from "vitest";
import { imperialSpy } from "./imperial-spy.ts";
import { proveClassBonusStealth } from "../../../testing/class-bonus-stealth.ts";

/** @covers l6gt7lh9v2-a1 */
describe("imperialSpy — Class Bonus Stealth", () => {
  proveClassBonusStealth(imperialSpy);
});

/** @covers l6gt7lh9v2-a2 */
for (const kill of [false, true])
  it(`prepares only after a kill by the Spy, lethal=${kill}`, () => {
    const { game, p, q, object } = cardScenario(imperialSpy, {
      zones: { field: [imperialSpy, galesMare] },
      opponent: { field: [giantTortoise, blitzMage, woodlandSquirrels] },
    });
    const champion = p.zone("field")[0]!;
    p.declareAttack(galesMare, q.card(blitzMage));
    game.resolveCombatWithoutRetaliation();
    expect(object(champion).counters.preparation ?? 0).toBe(0);
    p.declareAttack(imperialSpy, q.card(kill ? woodlandSquirrels : giantTortoise));
    expect(object(champion).counters.preparation ?? 0).toBe(0);
    game.resolveCombatWithoutRetaliation();
    expect(object(champion).counters.preparation ?? 0).toBe(kill ? 1 : 0);
    expect(object(q.zone("field")[0]!).counters.preparation ?? 0).toBe(0);
  });
