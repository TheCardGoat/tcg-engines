import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { waterBarrier } from "../../DOA/actions/water-barrier.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { imperialRifleman } from "../../P24/allies/imperial-rifleman.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { dianWeiValorantFury } from "./dian-wei-valorant-fury.ts";
import { it, expect } from "vitest";

/** @covers h42l1w67ry-a1 */
/** @covers h42l1w67ry-a2 */
for (const matching of [true, false])
  for (const water of [2, 3, 6])
    it(`counts friendly Humans on entry and gives only other friendly Humans Deluge power, water=${water}, class=${matching}`, () => {
      const { game, p, q, object, stat, activateFor } = cardScenario(dianWeiValorantFury, {
        matching,
        reserve: 4,
        zones: {
          field: [blitzMage, imperialRifleman, giantTortoise],
          graveyard: copies(water, waterBarrier),
          hand: [dianWeiValorantFury],
          "main-deck": [...copies(3, waterBarrier), giantTortoise],
        },
        opponent: { field: [blitzMage], graveyard: copies(6, waterBarrier) },
      });
      const own = p.card(dianWeiValorantFury),
        other = p.card(blitzMage),
        rifle = p.card(imperialRifleman),
        animal = p.card(giantTortoise),
        theirs = q.card(blitzMage);
      activateFor(own, 3);
      passEffectsStack(game);
      expect(object(own).zone).toBe("field");
      expect(p.zone("main-deck")).toHaveLength(matching ? 1 : 4);
      expect(p.cards(waterBarrier, { zone: "graveyard" })).toHaveLength(water + (matching ? 3 : 0));
      const bonus = Number(matching && water >= 3);
      expect([own, other, rifle, animal, theirs].map((c) => stat(c, "power"))).toEqual([
        2,
        3 + bonus,
        1 + bonus,
        1,
        3,
      ]);
    });
