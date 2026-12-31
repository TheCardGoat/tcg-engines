import { passEffectsStack } from "../../../testing/decisions.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { stormSlime } from "../../P24/allies/storm-slime.ts";
import { fracturize } from "../../FTC/actions/fracturize.ts";
import { reliableBlade } from "./reliable-blade.ts";
import { it, expect } from "vitest";

/** @covers LtwQoptWzR-a1 */
for (const matching of [true, false])
  for (const count of [2, 3, 4])
    it(`counts only the controller's banished advanced cards for Spellshroud, class=${matching}, advanced=${count}`, () => {
      const { p, game, object, pay } = cardScenario(reliableBlade, {
        matching,
        reserve: 2,
        zones: {
          field: [reliableBlade],
          hand: [fracturize],
          banishment: [...copies(count, stormSlime), giantTortoise],
          graveyard: [stormSlime],
        },
        opponent: { banishment: copies(4, stormSlime) },
      });
      const blade = p.card(reliableBlade),
        active = matching && count >= 3;
      expect(
        grandArchiveObjectActiveKeywords(game.program, game.state, object(blade)).some(
          (k) => k.name === "spellshroud",
        ),
      ).toBe(active);
      const cast = () =>
        p.activate(fracturize, {
          reservePayment: pay(2),
          targets: { "target-object": [blade.objectId] },
        });
      if (active) expect(cast).toThrow();
      else {
        cast();
        passEffectsStack(game);
        expect(
          grandArchiveObjectActiveKeywords(game.program, game.state, object(blade)).some(
            (k) => k.name === "reservable",
          ),
        ).toBe(true);
      }
    });
