import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { speedPotion } from "../../RDO/items/speed-potion.ts";
import { potionInfusionBlaze } from "./potion-infusion-blaze.ts";
import { it, expect } from "vitest";

/** @covers 8bki6fxxgm-a1 */
for (const expired of [false, true])
  it(`grants a sacrifice trigger that only targets an attacking ally, expired=${expired}`, () => {
    const { game, p, q, object, pay } = cardScenario(potionInfusionBlaze, {
      reserve: 1,
      zones: {
        hand: [potionInfusionBlaze],
        field: [speedPotion, giantTortoise],
        "main-deck": copies(6),
      },
      opponent: { field: [giantTortoise], "main-deck": copies(6) },
    });
    const potion = p.card(speedPotion),
      ally = p.card(giantTortoise),
      defender = q.card(giantTortoise);
    p.activate(potionInfusionBlaze, {
      reservePayment: pay(1),
      targets: { "target-1": [potion.objectId] },
    });
    passEffectsStack(game);
    expect(object(potion).states.has("rested")).toBe(true);
    if (expired) advanceToMain(game, p.id, game.state.turn.number);
    p.declareAttack(ally, defender);
    p.activateAbility(potion, "0Z1r8GC8a8-a3");
    if (!expired) announceTrigger(game, [ally], [[defender], [p.zone("field")[0]!]]);
    passEffectsStack(game);
    expect(game.markedDamage(ally.objectId)).toBe(expired ? 0 : 4);
    expect(object(potion).zone).toBe("graveyard");
    game.resolveCombatWithoutRetaliation();
    expect(game.markedDamage(defender.objectId)).toBe(1);
  });
