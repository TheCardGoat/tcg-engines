import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { waterBarrier } from "../../DOA/actions/water-barrier.ts";
import { imperialRifleman } from "../../P24/allies/imperial-rifleman.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { ardusFloodborneDeacon } from "../../RDO/allies/ardus-floodborne-deacon.ts";
import { describe, it, expect } from "vitest";
import { drownedExorcist } from "./drowned-exorcist.ts";
import { proveDelugeDeath } from "../../../testing/deluge-death.ts";

/** @covers qe1pkerbi3-a2 */
describe("drownedExorcist Deluge death trigger", () => proveDelugeDeath(drownedExorcist, 8, 2, 0));

/** @covers qe1pkerbi3-a1 */
for (const level of [1, 2, 3])
  for (const empty of [true, false])
    it(`banishes all non-Water cards for each player at level two, level=${level}, opponent empty=${empty}`, () => {
      const { p, q, game, activateFor, object } = cardScenario(drownedExorcist, {
        level,
        reserve: 5,
        zones: {
          hand: [drownedExorcist],
          graveyard: [ardusFloodborneDeacon, giantTortoise, blitzMage, imperialRifleman],
        },
        opponent: { graveyard: empty ? [] : [waterBarrier, blitzMage] },
      });
      const moved = [p.card(blitzMage), p.card(imperialRifleman), ...q.cards(blitzMage)];
      activateFor(drownedExorcist, 4);
      passEffectsStack(game);
      expect(game.state.decision).toBeNull();
      for (const card of moved)
        expect(object(card).zone).toBe(level >= 2 ? "banishment" : "graveyard");
      expect(p.zone("graveyard")).toHaveLength(level >= 2 ? 2 : 4);
      expect(q.zone("graveyard")).toHaveLength(empty ? 0 : level >= 2 ? 1 : 2);
      expect(object(p.card(ardusFloodborneDeacon)).zone).toBe("graveyard");
      expect(object(p.card(giantTortoise)).zone).toBe("graveyard");
    });
