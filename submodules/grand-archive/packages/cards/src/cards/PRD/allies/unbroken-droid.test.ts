import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { channelingStone } from "../../DOA/items/channeling-stone.ts";
import { draughtOfStamina } from "../items/draught-of-stamina.ts";
import { tonicOfRemembrance } from "../../MRC/items/tonic-of-remembrance.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { unbrokenDroid } from "./unbroken-droid.ts";
import { it, expect } from "vitest";

/** @covers POD9hwHYy0-a1 */
for (const choice of ["none", "weapon", "item"])
  it(`announces at most one eligible object after entering, ${choice}`, () => {
    const { game, p, q, object, activateFor } = cardScenario(unbrokenDroid, {
      reserve: 5,
      zones: { hand: [unbrokenDroid], field: [trainingSword] },
      opponent: { field: [tonicOfRemembrance, draughtOfStamina, channelingStone, blitzMage] },
    });
    const sword = p.card(trainingSword),
      item = q.card(tonicOfRemembrance);
    activateFor(unbrokenDroid, 4);
    passEffectsStack(game);
    announceTrigger(game, choice === "none" ? [] : [choice === "weapon" ? sword : item], [
      [item, sword],
      [q.card(blitzMage)],
      [q.card(draughtOfStamina)],
      [q.card(channelingStone)],
    ]);
    expect(object(item).zone).toBe("field");
    passEffectsStack(game);
    expect(object(item).zone).toBe(choice === "item" ? "graveyard" : "field");
    expect(object(sword).zone).toBe(choice === "weapon" ? "banishment" : "field");
  });
