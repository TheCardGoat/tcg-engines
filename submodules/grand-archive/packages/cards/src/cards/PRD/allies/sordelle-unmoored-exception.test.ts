import { describe } from "vitest";
import { sordelleUnmooredException } from "./sordelle-unmoored-exception.ts";
import { powercell } from "../../MRC/tokens/powercell.ts";
import { proveSummonOnEnter } from "../../../testing/summon-on-enter.ts";
/** @covers ROjhG3L1iy-a1 */
describe("sordelleUnmooredException", () => {
  proveSummonOnEnter({
    card: sordelleUnmooredException,
    token: powercell,
    cost: 3,
    count: 1,
    abilityId: "ROjhG3L1iy-a1",
    rested: true,
  });
});

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { chargedDirective } from "../../MRC/attacks/charged-directive.ts";

/** @covers ROjhG3L1iy-a2 */
for (const actor of ["p1", "p2"])
  for (const position of [0, 5, 6, "none", "short", "empty"] as const)
    it(`${actor}: scavenges the first Automaton at position ${position}`, () => {
      const champion = enableAllTestElements(
        createClassBonusTestChampion(sordelleUnmooredException, false, "activation-discount"),
      );
      const cards = Array.from(
        { length: position === "empty" ? 0 : position === "short" ? 3 : 9 },
        () => woodlandSquirrels,
      );
      if (typeof position === "number") {
        cards[position] = chargedDirective;
        cards[8] = chargedDirective;
      }
      const owner = {
        champion,
        preserveMainDeckOrder: true,
        zones: {
          field: [sordelleUnmooredException, powercell],
          hand: Array.from({ length: 4 }, () => woodlandSquirrels),
          "main-deck": cards,
        },
      };
      const foe = { champion, zones: { field: [powercell], "main-deck": [chargedDirective] } };
      let game = GrandArchiveTestEngine.startFixture({
        firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
        playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
        playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
      });
      const p = game.player(actor),
        q = game.player(actor === "p1" ? "p2" : "p1"),
        source = p.card(sordelleUnmooredException),
        cell = p.card(powercell),
        deck = p.zone("main-deck"),
        otherDeck = q.zone("main-deck");
      const pay = (n: number) =>
        p
          .cards(woodlandSquirrels, { zone: "hand" })
          .slice(0, n)
          .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
      const before = structuredClone(game.state);
      for (const choices of [[], [q.card(powercell).objectId], [source.objectId]]) {
        expect(() =>
          p.activateAbility(source, "ROjhG3L1iy-a2", {
            reservePayment: pay(3),
            costSelections: [choices],
          }),
        ).toThrow();
        expect(game.state).toEqual(before);
      }
      expect(() =>
        p.activateAbility(source, "ROjhG3L1iy-a2", {
          reservePayment: pay(2),
          costSelections: [[cell.objectId]],
        }),
      ).toThrow();
      expect(game.state).toEqual(before);
      p.activateAbility(source, "ROjhG3L1iy-a2", {
        reservePayment: pay(3),
        costSelections: [[cell.objectId]],
      });
      expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(true);
      expect(game.state.objects[cell.objectId]?.zone).not.toBe("field");
      expect(p.zone("memory")).toHaveLength(3);
      expect(p.zone("main-deck")).toEqual(deck);
      game = restoreImbuedEntry(game);
      const history = game.state.eventHistory.length;
      passEffectsStack(game);
      const current = game.player(actor),
        hit = typeof position === "number" && position < 6,
        revealed = hit ? position + 1 : Math.min(6, deck.length),
        taken = hit ? deck[position] : undefined;
      expect(
        game.state.eventHistory
          .slice(history)
          .filter((e) => e.type === "card-revealed")
          .map((e) => e.objectId),
      ).toEqual(deck.slice(0, revealed).map((c) => c.objectId));
      if (taken) expect(current.zone("hand")).toContainEqual(taken);
      expect(current.zone("hand")).toHaveLength(1 + Number(hit));
      const remaining = current.zone("main-deck");
      expect(remaining.slice(0, deck.length - revealed)).toEqual(deck.slice(revealed));
      expect(new Set(remaining.slice(deck.length - revealed).map((c) => c.objectId))).toEqual(
        new Set(
          deck
            .slice(0, revealed)
            .filter((c) => c.objectId !== taken?.objectId)
            .map((c) => c.objectId),
        ),
      );
      expect(game.player(q.id).zone("main-deck")).toEqual(otherDeck);
      expect(game.state.decision).toBeNull();
    });
