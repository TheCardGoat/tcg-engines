import { describe } from "vitest";
import { signaltechOne } from "./signaltech-one.ts";
import { proveEntryTopFour } from "../../../testing/entry-top-four.ts";
/** @covers 7wKegim9Yl-a1 */
describe("SignalTech One — top-four ordering", () => proveEntryTopFour(signaltechOne, 1));

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";

/** @covers 7wKegim9Yl-a2 */
for (const actor of ["p1", "p2"])
  for (const ownTurn of [false, true])
    for (const deckSize of [0, 1, 2])
      it(`${actor}: sacrifices and draws on ${ownTurn ? "own" : "opposing"} turn with ${deckSize} cards`, () => {
        const champion = enableAllTestElements(
          createClassBonusTestChampion(signaltechOne, false, "activation-discount"),
        );
        const owner = {
          champion,
          zones: {
            field: [signaltechOne],
            hand: Array.from({ length: 3 }, () => woodlandSquirrels),
            memory: [woodlandSquirrels],
            "main-deck": Array.from({ length: deckSize }, () => woodlandSquirrels),
          },
        };
        const foe = {
          champion,
          zones: { field: [signaltechOne], "main-deck": [woodlandSquirrels] },
        };
        let game = GrandArchiveTestEngine.startFixture({
          firstPlayer: (actor === "p1") === ownTurn ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
        });
        let p = game.player(actor),
          q = game.player(actor === "p1" ? "p2" : "p1");
        if (!ownTurn) q.pass();
        const source = p.card(signaltechOne),
          targetDeck = p.zone("main-deck"),
          otherDeck = q.zone("main-deck"),
          paid = p
            .cards(woodlandSquirrels, { zone: "hand" })
            .slice(0, 2)
            .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
        const before = structuredClone(game.state);
        expect(() =>
          p.activateAbility(source, "7wKegim9Yl-a2", { reservePayment: paid.slice(0, 1) }),
        ).toThrow();
        expect(game.state).toEqual(before);
        p.activateAbility(source, "7wKegim9Yl-a2", { reservePayment: paid });
        expect(game.state.objects[source.objectId]!.zone).toBe("graveyard");
        expect(p.zone("memory")).toHaveLength(3);
        expect(p.zone("main-deck")).toEqual(targetDeck);
        game = restoreImbuedEntry(game);
        p = game.player(actor);
        q = game.player(q.id);
        passEffectsStack(game);
        expect(game.state.players[p.id]!.lost).toBe(deckSize === 0);
        expect(p.zone("memory")).toHaveLength(3 + Number(deckSize > 0));
        if (deckSize) expect(game.state.objects[targetDeck[0]!.objectId]!.zone).toBe("memory");
        expect(q.zone("main-deck")).toEqual(otherDeck);
        expect(q.cards(signaltechOne, { zone: "field" })).toHaveLength(1);
      });
