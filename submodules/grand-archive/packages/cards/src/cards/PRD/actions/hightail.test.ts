import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { imperialRifleman } from "../../P24/allies/imperial-rifleman.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { hightail } from "./hightail.ts";
import { it, expect } from "vitest";

/** @covers Xy8loj55gJ-a1 */
for (const ranger of [true, false])
  it(`always makes the target distant and draws into the caster's memory only for a Ranger, ranger=${ranger}`, () => {
    const { game, p, q, object, activateFor } = cardScenario(hightail, {
      reserve: 2,
      zones: { hand: [hightail], "main-deck": [blitzMage] },
      opponent: { field: [giantTortoise, imperialRifleman] },
    });
    const ally = q.card(ranger ? imperialRifleman : giantTortoise),
      top = p.zone("main-deck")[0]!;
    activateFor(hightail, 1, { targets: { "target-1": [ally.objectId] } });
    expect(object(ally).states.has("distant")).toBe(false);
    passEffectsStack(game);
    expect(object(ally).states.has("distant")).toBe(true);
    expect(object(top).zone).toBe(ranger ? "memory" : "main-deck");
    expect(q.zone("memory")).toHaveLength(0);
  });
