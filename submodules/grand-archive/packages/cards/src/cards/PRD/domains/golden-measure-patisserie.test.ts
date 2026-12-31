import { describe } from "vitest";
import { goldenMeasurePatisserie } from "./golden-measure-patisserie.ts";
import { proveEntryCounter } from "../../../testing/entry-counter.ts";
/** @covers Bq2kynKJvx-a1 */
describe("golden-measure-patisserie — entry counter", () =>
  proveEntryCounter(goldenMeasurePatisserie, "buff", 1));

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
import { cooktechMixer } from "../items/cooktech-mixer.ts";
import { smolderingCook } from "../allies/smoldering-cook.ts";
import { deliciousPastry } from "../tokens/delicious-pastry.ts";

/** @covers Bq2kynKJvx-a2 */
for (const actor of ["p1", "p2"])
  for (const count of [0, 1, 2, 3, 4])
    it(`${actor}: ${count} Kitchen items reduce the pastry cost to ${Math.max(0, 3 - count)}`, () => {
      const champion = enableAllTestElements(
        createClassBonusTestChampion(goldenMeasurePatisserie, false, "activation-discount"),
      );
      const deck = Array.from({ length: 8 }, () => woodlandSquirrels);
      const owner = {
        champion,
        zones: {
          field: [
            goldenMeasurePatisserie,
            smolderingCook,
            powercell,
            ...Array.from({ length: count }, () => cooktechMixer),
          ],
          hand: Array.from({ length: 6 }, () => woodlandSquirrels),
          "main-deck": deck,
        },
      };
      const foe = {
        champion,
        zones: { field: [cooktechMixer, cooktechMixer, deliciousPastry], "main-deck": deck },
      };
      let game = GrandArchiveTestEngine.startFixture({
        firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
        playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
        playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
      });
      let p = game.player(actor),
        q = game.player(actor === "p1" ? "p2" : "p1");
      const source = p.card(goldenMeasurePatisserie),
        price = Math.max(0, 3 - count),
        pay = (n: number) =>
          game
            .player(actor)
            .cards(woodlandSquirrels, { zone: "hand" })
            .slice(0, n)
            .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
      const before = structuredClone(game.state);
      for (const invalid of [price + 1, ...(price > 0 ? [price - 1] : [])]) {
        expect(() =>
          p.activateAbility(source, "Bq2kynKJvx-a2", { reservePayment: pay(invalid) }),
        ).toThrow();
        expect(game.state).toEqual(before);
      }
      for (let n = 1; n <= 2; n++) {
        p.activateAbility(source, "Bq2kynKJvx-a2", { reservePayment: pay(price) });
        expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(true);
        expect(p.cards(deliciousPastry, { zone: "field" })).toHaveLength(n - 1);
        game = restoreImbuedEntry(game);
        p = game.player(actor);
        q = game.player(q.id);
        passEffectsStack(game);
        const pastries = p.cards(deliciousPastry, { zone: "field" });
        expect(pastries).toHaveLength(n);
        for (const pastry of pastries) {
          expect(game.state.objects[pastry.objectId]!.isToken).toBe(true);
          expect(game.state.objects[pastry.objectId]!.states.has("rested")).toBe(false);
        }
        expect(q.cards(deliciousPastry, { zone: "field" })).toHaveLength(1);
        if (n === 1) {
          const rested = structuredClone(game.state);
          expect(() =>
            p.activateAbility(source, "Bq2kynKJvx-a2", { reservePayment: pay(price) }),
          ).toThrow();
          expect(game.state).toEqual(rested);
          advanceToMain(game, actor, game.state.turn.number);
        }
      }
    });
