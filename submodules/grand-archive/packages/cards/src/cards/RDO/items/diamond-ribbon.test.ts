import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { twoOfHearts } from "../../DTR/allies/two-of-hearts.ts";
import { fiveOfSpades } from "../../DTR/allies/five-of-spades.ts";
import { boltOfDiamonds } from "../../SP4/actions/bolt-of-diamonds.ts";
import { threeOfDiamonds } from "../allies/three-of-diamonds.ts";
import { fourOfDiamonds } from "../allies/four-of-diamonds.ts";
import { eightOfSpades } from "../allies/eight-of-spades.ts";
import { diamondRibbon } from "./diamond-ribbon.ts";

/** @covers lVvU9lpJ3M-a1 */
for (const actor of ["p1", "p2"])
  for (const [allies, price] of [
    [[], 4],
    [[threeOfDiamonds], 3],
    [[threeOfDiamonds, threeOfDiamonds], 3],
    [[threeOfDiamonds, fourOfDiamonds], 2],
    [[threeOfDiamonds, fourOfDiamonds, eightOfSpades], 1],
    [[twoOfHearts, threeOfDiamonds, fourOfDiamonds, eightOfSpades], 0],
    [[twoOfHearts, threeOfDiamonds, fourOfDiamonds, fiveOfSpades, eightOfSpades], 0],
  ] as const)
    for (const X of [0, 1, 2])
      it(`${actor}: ${allies.length} Suited allies, cost ${price}, generate ${X}`, () => {
        const champion = enableAllTestElements(
          createClassBonusTestChampion(diamondRibbon, false, "activation-discount"),
        );
        const owner = {
          champion,
          zones: {
            field: [diamondRibbon, ...allies],
            banishment: [boltOfDiamonds],
            hand: Array.from({ length: 6 }, () => woodlandSquirrels),
          },
        };
        const foe = {
          champion,
          zones: { field: [threeOfDiamonds, fourOfDiamonds, eightOfSpades] },
        };
        let game = GrandArchiveTestEngine.startFixture({
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
        });
        const p = game.player(actor),
          source = p.card(diamondRibbon);
        const pay = (n: number) =>
          p
            .cards(woodlandSquirrels, { zone: "hand" })
            .slice(0, n)
            .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
        const activate = (n: number, x: number) =>
          p.activateAbility(source, "lVvU9lpJ3M-a1", {
            reservePayment: pay(n),
            variables: { X: x },
          });
        const before = structuredClone(game.state);
        for (const [n, x] of [
          ...(price > 0 ? [[price - 1, X]] : []),
          [price, -1],
          [price, 3],
          [price, 0.5],
        ]) {
          expect(() => activate(n!, x!)).toThrow();
          expect(game.state).toEqual(before);
        }
        activate(price, X);
        expect(game.state.objects[source.objectId]!.zone).toBe("banishment");
        expect(p.cards(boltOfDiamonds, { zone: "memory" })).toHaveLength(0);
        game = restoreImbuedEntry(game);
        passEffectsStack(game);
        expect(game.player(actor).cards(boltOfDiamonds, { zone: "memory" })).toHaveLength(X);
        expect(game.player(actor).zone("memory")).toHaveLength(price + X);
      });
