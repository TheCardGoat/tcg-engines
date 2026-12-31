import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { sparkAlight } from "../../DOA/actions/spark-alight.ts";
import { favorableWinds } from "../../DOA/actions/favorable-winds.ts";
import { azureProtectiveTrinket } from "./azure-protective-trinket.ts";

/** @covers m3pal7cpvn-a1 */
for (const actor of ["p1", "p2"])
  for (const own of [false, true])
    for (const count of [0, 1, 3])
      it(`${actor} targets ${count} fire cards in ${own ? "own" : "opponent's"} graveyard`, () => {
        const champion = enableAllTestElements(
          createClassBonusTestChampion(azureProtectiveTrinket, false, "activation-discount"),
        );
        const owner = {
          champion,
          zones: {
            field: [azureProtectiveTrinket],
            graveyard: [sparkAlight, sparkAlight, sparkAlight, sparkAlight, favorableWinds],
            hand: [sparkAlight],
          },
        };
        const foe = {
          champion,
          zones: {
            graveyard: [sparkAlight, sparkAlight, sparkAlight, sparkAlight, favorableWinds],
          },
        };
        let game = GrandArchiveTestEngine.startFixture({
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
        });
        let p = game.player(actor),
          q = game.player(actor === "p1" ? "p2" : "p1");
        const source = p.card(azureProtectiveTrinket);
        const graveOwner = own ? p : q;
        const fire = graveOwner.cards(sparkAlight, { zone: "graveyard" }).map((c) => c.objectId);
        const otherFire = (own ? q : p).cards(sparkAlight, { zone: "graveyard" })[0]!.objectId;
        const nonFire = graveOwner.card(favorableWinds, { zone: "graveyard" }).objectId;
        const hand = p.card(sparkAlight, { zone: "hand" }).objectId;
        for (const invalid of [
          [...fire],
          [fire[0]!, fire[0]!],
          [fire[0]!, otherFire],
          [nonFire],
          [hand],
        ]) {
          const before = game.state;
          expect(() =>
            p.activateAbility(source, "m3pal7cpvn-a1", {
              targets: { "target-graveyard-cards": invalid },
            }),
          ).toThrow();
          expect(game.state).toEqual(before);
        }
        p.activateAbility(source, "m3pal7cpvn-a1", {
          targets: { "target-graveyard-cards": fire.slice(0, count) },
        });
        expect(game.state.objects[source.objectId]!.zone).toBe("banishment");
        game = restoreImbuedEntry(game);
        p = game.player(actor);
        q = game.player(q.id);
        passEffectsStack(game);
        for (const [i, id] of fire.entries())
          expect(game.state.objects[id]!.zone).toBe(i < count ? "banishment" : "graveyard");
        expect(game.state.objects[otherFire]!.zone).toBe("graveyard");
        expect(game.state.objects[nonFire]!.zone).toBe("graveyard");
        expect(game.state.objects[hand]!.zone).toBe("hand");
      });
