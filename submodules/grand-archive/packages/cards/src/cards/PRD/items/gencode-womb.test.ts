import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { gencodeWomb } from "./gencode-womb.ts";
import { elysianOrphan } from "../allies/elysian-orphan.ts";
import { elysianTestSubject } from "../tokens/elysian-test-subject.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";

/** @covers 7IVQRtJFa8-a1 */
for (const actor of ["p1", "p2"])
  for (const dante of [false, true])
    for (const presence of ["none", "own", "opponent", "graveyard"])
      it(`${actor}: Dante=${dante}, Elysian=${presence}`, () => {
        const owner = {
          champion: lineageTestChampion(dante ? "Dante" : "Other", 0),
          zones: {
            field: [gencodeWomb, ...(presence === "own" ? [elysianOrphan] : [woodlandSquirrels])],
            graveyard: presence === "graveyard" ? [elysianOrphan] : [],
            hand: [woodlandSquirrels, woodlandSquirrels, woodlandSquirrels],
            "main-deck": [woodlandSquirrels, woodlandSquirrels],
          },
        };
        const opponent = {
          champion: lineageTestChampion("Opponent", 0),
          zones: {
            field: presence === "opponent" ? [elysianOrphan] : [],
            "main-deck": [woodlandSquirrels],
          },
        };
        let game = GrandArchiveTestEngine.startFixture({
          definitions: [elysianTestSubject],
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : opponent) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : opponent) },
        });
        const p = game.player(actor),
          q = game.player(actor === "p1" ? "p2" : "p1");
        const source = p.card(gencodeWomb).objectId;
        const deck = [...game.state.zones[p.id]["main-deck"]];
        const otherDeck = [...game.state.zones[q.id]["main-deck"]];
        const payment = p
          .cards(woodlandSquirrels, { zone: "hand" })
          .map((card) => ({ kind: "card" as const, cardId: card.objectId }));
        const before = structuredClone(game.state);
        expect(() =>
          p.activateAbility(gencodeWomb, "7IVQRtJFa8-a1", { reservePayment: payment.slice(0, 2) }),
        ).toThrow();
        expect(game.state).toEqual(before);
        if (!dante) {
          expect(() =>
            p.activateAbility(gencodeWomb, "7IVQRtJFa8-a1", { reservePayment: payment }),
          ).toThrow();
          expect(game.state).toEqual(before);
          return;
        }
        p.activateAbility(gencodeWomb, "7IVQRtJFa8-a1", { reservePayment: payment });
        expect(game.state.objects[source]?.zone).toBe("banishment");
        expect(game.state.zones[p.id].memory).toHaveLength(3);
        expect(game.state.zones[p.id]["main-deck"]).toEqual(deck);
        game = GrandArchiveTestEngine.fromState(
          game.program,
          restoreGrandArchiveMatchSnapshot(
            game.program,
            serializeGrandArchiveMatchSnapshot(game.state),
          ),
        );
        passEffectsStack(game);
        const tokens = Object.values(game.state.objects).filter(
          (object) =>
            object.definitionId === elysianTestSubject.canonicalId && object.zone === "field",
        );
        expect(tokens).toHaveLength(presence === "own" ? 0 : 1);
        if (presence !== "own")
          expect(tokens[0]).toMatchObject({ controllerId: p.id, ownerId: p.id });
        expect(game.state.zones[p.id].memory).toHaveLength(presence === "own" ? 4 : 3);
        expect(game.state.zones[p.id]["main-deck"]).toEqual(
          presence === "own" ? deck.slice(1) : deck,
        );
        if (presence === "own") expect(game.state.zones[p.id].memory).toContain(deck[0]);
        expect(game.state.zones[q.id]["main-deck"]).toEqual(otherDeck);
        expect(game.state.objects[source]?.zone).toBe("banishment");
        expect(() =>
          game.player(actor).activateAbility(gencodeWomb, "7IVQRtJFa8-a1", { reservePayment: [] }),
        ).toThrow();
        expect(game.state.decision).toBeNull();
        expect(game.state.stack).toHaveLength(0);
      });

for (const actor of ["p1", "p2"])
  for (const initiallyPresent of [false, true])
    it(`${actor} checks Elysian presence at resolution after ${initiallyPresent ? "removal" : "entry"}`, () => {
      const response = entryConditionResponse(
        `womb-${initiallyPresent}`,
        initiallyPresent
          ? {
              kind: "move",
              subject: {
                kind: "each",
                collection: {
                  zones: ["field"],
                  player: "controller",
                  filter: { kind: "subtype", oneOf: ["ELYSIAN"] },
                },
              },
              from: "field",
              destination: { zone: "banishment" },
            }
          : { kind: "summon", object: "Elysian Test Subject", controller: "controller" },
      );
      const owner = {
        champion: lineageTestChampion("Dante", 0),
        zones: {
          field: [gencodeWomb, ...(initiallyPresent ? [elysianOrphan] : [])],
          hand: [response, woodlandSquirrels, woodlandSquirrels, woodlandSquirrels],
          "main-deck": [woodlandSquirrels],
        },
      };
      const opponent = { champion: lineageTestChampion("Other", 0) };
      const game = GrandArchiveTestEngine.startFixture({
        definitions: [elysianTestSubject],
        firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
        playerOne: { id: "p1", ...(actor === "p1" ? owner : opponent) },
        playerTwo: { id: "p2", ...(actor === "p2" ? owner : opponent) },
      });
      const p = game.player(actor);
      const orphan = initiallyPresent ? p.card(elysianOrphan).objectId : undefined;
      p.activateAbility(gencodeWomb, "7IVQRtJFa8-a1", {
        reservePayment: p
          .cards(woodlandSquirrels, { zone: "hand" })
          .map((card) => ({ kind: "card", cardId: card.objectId })),
      });
      p.activate(response);
      passEffectsStack(game);
      expect(p.cards(elysianTestSubject, { zone: "field" })).toHaveLength(1);
      expect(game.state.zones[p.id].memory).toHaveLength(initiallyPresent ? 3 : 4);
      expect(game.state.zones[p.id]["main-deck"]).toHaveLength(initiallyPresent ? 1 : 0);
      if (orphan) expect(game.state.objects[orphan]?.zone).toBe("banishment");
      expect(game.state.stack).toHaveLength(0);
    });
