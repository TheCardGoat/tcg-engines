import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  grantTestChampionLevel,
} from "../../../testing/class-bonus-test-champion.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { anointedPurifier } from "../allies/anointed-purifier.ts";
import { pureCytosynth } from "../allies/pure-cytosynth.ts";
import { prideOfDemiourgos } from "./pride-of-demiourgos.ts";

/** @covers bupi7VU4of-a1 */
for (const actor of ["p1", "p2"])
  for (const level of [1, 2, 3])
    it(`${actor}: level ${level}, only the next card ignores Exalted`, () => {
      const base = createClassBonusTestChampion(prideOfDemiourgos, false, "activation-discount");
      const champion = grantTestChampionLevel(base, level);
      const owner = {
        champion,
        zones: {
          field: [prideOfDemiourgos],
          hand: [
            anointedPurifier,
            anointedPurifier,
            pureCytosynth,
            ...Array.from({ length: 8 }, () => woodlandSquirrels),
          ],
        },
      };
      const foe = { champion };
      const game = GrandArchiveTestEngine.startFixture({
        firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
        playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
        playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
      });
      const p = game.player(actor),
        source = p.card(prideOfDemiourgos);
      const pay = (n: number) =>
        p
          .cards(woodlandSquirrels, { zone: "hand" })
          .slice(0, n)
          .map((card) => ({ kind: "card" as const, cardId: card.objectId }));
      const initial = structuredClone(game.state);
      expect(() =>
        p.activate(p.cards(anointedPurifier, { zone: "hand" })[0]!, { reservePayment: pay(3) }),
      ).toThrow();
      expect(game.state).toEqual(initial);
      for (const n of level < 2 ? [1, 2, 3] : [1, 3]) {
        expect(() =>
          p.activateAbility(source, "bupi7VU4of-a1", { reservePayment: pay(n) }),
        ).toThrow();
        expect(game.state).toEqual(initial);
      }
      if (level < 2) return;
      p.activateAbility(source, "bupi7VU4of-a1", { reservePayment: pay(2) });
      expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(true);
      expect(p.zone("memory")).toHaveLength(2);
      passEffectsStack(game);
      const afterAbility = structuredClone(game.state);
      expect(() => p.activate(pureCytosynth, { reservePayment: pay(3) })).toThrow();
      expect(game.state).toEqual(afterAbility);
      p.activate(p.cards(anointedPurifier, { zone: "hand" })[0]!, { reservePayment: pay(3) });
      passEffectsStack(game);
      const afterFirst = structuredClone(game.state);
      expect(() =>
        p.activate(p.card(anointedPurifier, { zone: "hand" }), { reservePayment: pay(3) }),
      ).toThrow();
      expect(game.state).toEqual(afterFirst);
    });

it("a normal card consumes the next-play effect even without an Exalted requirement", () => {
  const champion = grantTestChampionLevel(
    createClassBonusTestChampion(prideOfDemiourgos, false, "activation-discount"),
    2,
  );
  const game = GrandArchiveTestEngine.startFixture({
    playerOne: {
      id: "p1",
      champion,
      zones: {
        field: [prideOfDemiourgos],
        hand: [anointedPurifier, ...Array.from({ length: 6 }, () => woodlandSquirrels)],
      },
    },
    playerTwo: { id: "p2", champion },
  });
  const p = game.player("p1");
  const squirrels = () => p.cards(woodlandSquirrels, { zone: "hand" });
  p.activateAbility(p.card(prideOfDemiourgos), "bupi7VU4of-a1", {
    reservePayment: squirrels()
      .slice(0, 2)
      .map((card) => ({ kind: "card", cardId: card.objectId })),
  });
  passEffectsStack(game);
  p.activate(squirrels()[0]!);
  passEffectsStack(game);
  expect(() =>
    p.activate(anointedPurifier, {
      reservePayment: squirrels()
        .slice(0, 3)
        .map((card) => ({ kind: "card", cardId: card.objectId })),
    }),
  ).toThrow();
});
