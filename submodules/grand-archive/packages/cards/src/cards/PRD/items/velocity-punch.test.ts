import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { demolition } from "../../HVN/actions/demolition.ts";
import { clericRobes } from "../../P24/items/cleric-robes.ts";
import { velocityPunch } from "./velocity-punch.ts";

/** @covers rZSnsLUzEd-a1 */
for (const actor of ["p1", "p2"])
  for (const deckSize of [0, 1, 2, 3])
    it(`${actor}: sacrifices, deals unpreventable damage and draws from ${deckSize} cards`, () => {
      const champion = enableAllTestElements(
        createClassBonusTestChampion(velocityPunch, false, "activation-discount"),
      );
      const owner = {
        champion,
        zones: {
          field: [velocityPunch, clericRobes],
          hand: [demolition, ...Array.from({ length: 7 }, () => woodlandSquirrels)],
          "main-deck": Array.from({ length: deckSize }, () => woodlandSquirrels),
        },
      };
      const foe = { champion, zones: { "main-deck": [woodlandSquirrels] } };
      let game = GrandArchiveTestEngine.startFixture({
        firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
        playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
        playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
      });
      let p = game.player(actor),
        q = game.player(actor === "p1" ? "p2" : "p1");
      const source = p.card(velocityPunch),
        hero = p.card(champion),
        opponent = q.card(champion);
      const pay = (n: number) =>
        game
          .player(actor)
          .cards(woodlandSquirrels, { zone: "hand" })
          .slice(0, n)
          .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
      p.activateAbility(p.card(clericRobes), "pv4n1n3gyg-a2", { reservePayment: pay(1) });
      passEffectsStack(game);
      const before = structuredClone(game.state);
      expect(() =>
        p.activateAbility(source, "rZSnsLUzEd-a1", { reservePayment: pay(2) }),
      ).toThrow();
      expect(game.state).toEqual(before);
      const deck = p.zone("main-deck"),
        memory = p.zone("memory").length;
      p.activateAbility(source, "rZSnsLUzEd-a1", { reservePayment: pay(3) });
      expect(game.state.objects[source.objectId]!.zone).toBe("graveyard");
      expect(game.markedDamage(hero.objectId)).toBe(0);
      expect(p.zone("main-deck")).toEqual(deck);
      game = restoreImbuedEntry(game);
      p = game.player(actor);
      q = game.player(q.id);
      passEffectsStack(game);
      expect(game.markedDamage(hero.objectId)).toBe(3);
      expect(game.markedDamage(opponent.objectId)).toBe(0);
      expect(p.zone("memory")).toHaveLength(memory + 3 + Math.min(2, deckSize));
      for (const card of deck.slice(0, 2))
        expect(game.state.objects[card.objectId]!.zone).toBe("memory");
      expect(game.state.players[p.id]!.lost).toBe(deckSize < 2);
      if (deckSize >= 2) {
        p.activate(demolition, {
          reservePayment: pay(3),
          targets: { "target-1": [hero.objectId] },
        });
        passEffectsStack(game);
        expect(game.markedDamage(hero.objectId)).toBe(5);
      }
    });
