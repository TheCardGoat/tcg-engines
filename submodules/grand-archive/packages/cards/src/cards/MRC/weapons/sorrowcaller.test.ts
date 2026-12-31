import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { stormSlime } from "../../P24/allies/storm-slime.ts";
import { steelSlug } from "../items/steel-slug.ts";
import { sorrowcaller } from "./sorrowcaller.ts";
import { it, expect } from "vitest";

/** @covers dv3zb9p4lg-a1 */
for (const [matching, empty, ally] of [
  [true, false, false],
  [true, true, false],
  [false, false, false],
  [true, false, true],
] as const)
  it(`reveals only the hit opponent's memory and counts reserve three or greater, class=${matching}, empty=${empty}, ally=${ally}`, () => {
    const { p, q, game, object } = cardScenario(sorrowcaller, {
      matching,
      zones: { field: [sorrowcaller, steelSlug], memory: copies(4, blitzMage) },
      opponent: {
        memory: empty ? [] : [stormSlime, giantTortoise, blitzMage, ...copies(1)],
        field: [giantTortoise],
      },
    });
    const weapon = p.card(sorrowcaller),
      target = ally ? q.card(giantTortoise, { zone: "field" }) : q.zone("field")[0]!,
      memory = q.zone("memory");
    p.activateAbility(p.card(steelSlug), "ao8bki6fxx-a2", {
      targets: { "target-weapon": [weapon.objectId] },
    });
    passEffectsStack(game);
    p.declareAttack(p.zone("field")[0]!, target, { weaponIds: [weapon.objectId] });
    game.resolveCombatWithoutRetaliation();
    const reveal = matching && !ally && !empty;
    expect(
      game.state.eventHistory.flatMap((event) =>
        event.type === "card-revealed" && event.from === "memory" ? [event.objectId] : [],
      ),
    ).toEqual(reveal ? memory.map((c) => c.objectId) : []);
    expect(q.zone("memory")).toEqual(memory);
    expect(game.markedDamage(target.objectId)).toBe(reveal ? 6 : 4);
    expect(object(weapon).zone).toBe("banishment");
  });
