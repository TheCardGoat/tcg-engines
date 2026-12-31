import { describe } from "vitest";
import { smolderingCook } from "./smoldering-cook.ts";
import { proveClassBonusStealth } from "../../../testing/class-bonus-stealth.ts";
/** @covers HtxzN0sQCJ-a1 */
describe("smolderingCook — Class Bonus Stealth", () => {
  proveClassBonusStealth(smolderingCook);
});

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { powercell } from "../../MRC/tokens/powercell.ts";
import { deliciousPastry } from "../tokens/delicious-pastry.ts";
import { hotCake } from "../items/hot-cake.ts";

/** @covers HtxzN0sQCJ-a2 */
for (const actor of ["p1", "p2"])
  for (const own of [false, true])
    it(`${actor}: sacrifices Food to damage ${own ? "own" : "opposing"} champion`, () => {
      const champion = enableAllTestElements(
        createClassBonusTestChampion(smolderingCook, false, "activation-discount"),
      );
      const deck = Array.from({ length: 8 }, () => woodlandSquirrels);
      const owner = {
        champion,
        zones: {
          field: [smolderingCook, deliciousPastry, hotCake, powercell, woodlandSquirrels],
          "main-deck": deck,
        },
      };
      const foe = {
        champion,
        zones: { field: [deliciousPastry, woodlandSquirrels], "main-deck": deck },
      };
      let game = GrandArchiveTestEngine.startFixture({
        firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
        playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
        playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
      });
      let p = game.player(actor),
        q = game.player(actor === "p1" ? "p2" : "p1"),
        source = p.card(smolderingCook),
        target = (own ? p : q).card(champion),
        other = (own ? q : p).card(champion),
        foods = [p.card(deliciousPastry), p.card(hotCake)];
      const before = structuredClone(game.state);
      for (const ids of [
        [],
        [source.objectId],
        [p.card(powercell).objectId],
        [q.card(deliciousPastry).objectId],
      ]) {
        expect(() =>
          p.activateAbility(source, "HtxzN0sQCJ-a2", {
            targets: { "target-1": [target.objectId] },
            costSelections: [ids],
          }),
        ).toThrow();
        expect(game.state).toEqual(before);
      }
      for (const ids of [
        [],
        [p.card(woodlandSquirrels, { zone: "field" }).objectId],
        [target.objectId, other.objectId],
      ]) {
        expect(() =>
          p.activateAbility(source, "HtxzN0sQCJ-a2", {
            targets: { "target-1": ids },
            costSelections: [[foods[0]!.objectId]],
          }),
        ).toThrow();
        expect(game.state).toEqual(before);
      }
      for (let n = 1; n <= 2; n++) {
        p.activateAbility(source, "HtxzN0sQCJ-a2", {
          targets: { "target-1": [target.objectId] },
          costSelections: [[foods[n - 1]!.objectId]],
        });
        expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(true);
        expect(game.state.objects[foods[n - 1]!.objectId]?.zone).not.toBe("field");
        expect(game.markedDamage(target.objectId)).toBe(3 * (n - 1));
        game = restoreImbuedEntry(game);
        p = game.player(actor);
        q = game.player(q.id);
        passEffectsStack(game);
        expect(game.markedDamage(target.objectId)).toBe(3 * n);
        expect(game.markedDamage(other.objectId)).toBe(0);
        if (n === 1) advanceToMain(game, actor, game.state.turn.number);
      }
    });
