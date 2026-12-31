import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
  grantTestChampionLevel,
} from "../../../testing/class-bonus-test-champion.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { scepterOfLumina } from "./scepter-of-lumina.ts";
import { proveLevelUpDamage } from "../../../testing/level-up-damage.ts";

/** @covers e5o3cm9lbe-a1 */
describe("Scepter of Lumina — level-up damage", () =>
  proveLevelUpDamage(scepterOfLumina, true, "e5o3cm9lbe-a1"));

/** @covers e5o3cm9lbe-a2 */
for (const actor of ["p1", "p2"])
  for (const level of [2, 3, 4])
    it(`${actor}: level ${level} must pay five reserve before drawing`, () => {
      const base = createClassBonusTestChampion(scepterOfLumina, false, "activation-discount");
      const champion = enableAllTestElements(grantTestChampionLevel(base, level));
      const foeChampion = enableAllTestElements(grantTestChampionLevel(base, 4));
      const owner = {
        champion,
        zones: {
          field: [scepterOfLumina],
          hand: Array.from({ length: 6 }, () => woodlandSquirrels),
          "main-deck": [woodlandSquirrels, woodlandSquirrels],
        },
      };
      const foe = { champion: foeChampion, zones: { "main-deck": [woodlandSquirrels] } };
      const game = GrandArchiveTestEngine.startFixture({
        firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
        playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
        playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
      });
      const p = game.player(actor),
        q = game.player(actor === "p1" ? "p2" : "p1");
      const source = p.card(scepterOfLumina),
        deck = p.zone("main-deck"),
        opponentDeck = q.zone("main-deck");
      const cards = p.cards(woodlandSquirrels, { zone: "hand" });
      const pay = (n: number) =>
        cards.slice(0, n).map((card) => ({ kind: "card" as const, cardId: card.objectId }));
      const before = structuredClone(game.state);
      for (const n of level < 3 ? [4, 5, 6] : [4, 6]) {
        expect(() =>
          p.activateAbility(source, "e5o3cm9lbe-a2", { reservePayment: pay(n) }),
        ).toThrow();
        expect(game.state).toEqual(before);
      }
      if (level < 3) return;
      p.activateAbility(source, "e5o3cm9lbe-a2", { reservePayment: pay(5) });
      expect(game.state.objects[source.objectId]!.zone).toBe("banishment");
      expect(p.zone("memory")).toHaveLength(5);
      expect(p.zone("main-deck")).toEqual(deck);
      passEffectsStack(game);
      expect(p.zone("main-deck")).toEqual(deck.slice(1));
      expect(p.zone("hand").map((card) => card.objectId)).toContain(deck[0]!.objectId);
      expect(q.zone("main-deck")).toEqual(opponentDeck);
    });
