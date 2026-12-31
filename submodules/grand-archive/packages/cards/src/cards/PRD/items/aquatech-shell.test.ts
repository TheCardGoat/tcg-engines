import { damageScenario } from "../../../testing/damage-scenario.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { proveClassBonusFloatingMemory } from "../../../testing/class-bonus-floating-memory.ts";
import { aquatechShell } from "./aquatech-shell.ts";
import { proveIntrinsicLink } from "../../../testing/intrinsic-link.ts";
import { potionOfHealing } from "../../ALC/items/potion-of-healing.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";

/** @covers QZT9pQQltw-a3 */
describe("AquaTech Shell — Class Bonus Floating Memory", () => {
  proveClassBonusFloatingMemory({ card: aquatechShell });
});

/** @covers QZT9pQQltw-a1 */
describe("Aquatech Shell — Link", () => {
  proveIntrinsicLink({
    card: aquatechShell,
    host: woodlandSquirrels,
    invalidHost: potionOfHealing,
  });
});

/** @covers QZT9pQQltw-a2 */
for (const damage of [1, 3])
  it(`adds life to only the linked ally and recovers on its attack, damage=${damage}`, () => {
    const { game, p, q, pay, object, stat } = damageScenario(aquatechShell, damage, {
      reserve: 3,
      zones: { hand: [aquatechShell], field: [giantTortoise, blitzMage] },
    });
    const hero = p.zone("field")[0]!,
      host = p.card(giantTortoise),
      other = p.card(blitzMage),
      foe = q.zone("field")[0]!;
    const base = stat(other, "life");
    p.activate(aquatechShell, {
      reservePayment: pay(3),
      targets: { "intrinsic-link-target": [host.objectId] },
    });
    passEffectsStack(game);
    expect(stat(host, "life")).toBe(8);
    expect(stat(other, "life")).toBe(base);
    p.declareAttack(other, foe);
    game.resolveCombatWithoutRetaliation();
    expect(object(hero).damage).toBe(damage);
    p.declareAttack(host, foe);
    game.resolveCombatWithoutRetaliation();
    expect(object(hero).damage).toBe(Math.max(0, damage - 2));
  });
