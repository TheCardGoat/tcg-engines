import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { lineageTestChampion, proveChampionLineage } from "../../../testing/champion-lineage.ts";
import { advanceToMain, answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { arrangeGlimpse, glimpseDeck } from "../../../testing/glimpse-resolution.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { marchOn } from "../../SP4/attacks/march-on.ts";
import { goldenPawn } from "../allies/golden-pawn.ts";
import { goldenRook } from "../allies/golden-rook.ts";
import { pawnPiece } from "../tokens/pawn-piece.ts";
import { aliceWhimsMonarch } from "./alice-whims-monarch.ts";

/** @covers 9K4etFOi4M-a1 */
describe("Alice, Whim's Monarch — Lineage restriction", () => {
  proveChampionLineage({
    card: aliceWhimsMonarch,
    lineageName: "Alice",
    level: 2,
    memoryCost: 2,
  });
});

/** @covers 9K4etFOi4M-a3 */
for (const actor of ["p1", "p2"])
  for (const board of ["none", "token", "printed", "opponent", "graveyard"] as const)
    for (const rested of [false, true])
      for (const response of ["none", "add", "remove"] as const)
        it(`${actor}: pawn=${board}, rested=${rested}, response=${response}`, () => {
          const rest = entryConditionResponse("alice-rest", {
            kind: "rest",
            subject: { kind: "champion", player: "controller" },
          });
          const add = entryConditionResponse("alice-add", {
            kind: "summon",
            object: "Pawn Piece",
            controller: "controller",
          });
          const remove = entryConditionResponse("alice-remove", {
            kind: "banish-object",
            subject: {
              kind: "each",
              collection: {
                zones: ["field"],
                player: "controller",
                filter: { kind: "subtype", oneOf: ["PAWN"] },
              },
            },
          });
          const owner = {
            champion: lineageTestChampion("Alice", 0),
            lineage: [aliceWhimsMonarch],
            zones: {
              field: [
                woodlandSquirrels,
                ...(board === "token" ? [pawnPiece] : board === "printed" ? [goldenPawn] : []),
              ],
              graveyard: board === "graveyard" ? [goldenPawn] : [],
              hand: [rest, add, remove],
              "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
            },
          };
          const foe = {
            champion: lineageTestChampion("Alice", 0),
            lineage: [aliceWhimsMonarch],
            zones: {
              field: board === "opponent" ? [goldenPawn, pawnPiece] : [],
              "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
            },
          };
          let game = GrandArchiveTestEngine.startFixture({
            definitions: [pawnPiece],
            firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
            playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
            playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
          });
          const p = game.player(actor),
            q = game.player(actor === "p1" ? "p2" : "p1"),
            source = p.card(owner.champion);
          const otherField = q.zone("field");
          if (rested) {
            p.activate(rest);
            passEffectsStack(game);
          }
          const initial = p.cards(pawnPiece, { zone: "field" }).length;
          if (rested) {
            const before = structuredClone(game.state);
            expect(() => p.activateAbility(source, "9K4etFOi4M-a3")).toThrow();
            expect(game.state).toEqual(before);
            return;
          }
          p.activateAbility(source, "9K4etFOi4M-a3");
          expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(true);
          expect(p.cards(pawnPiece, { zone: "field" })).toHaveLength(initial);
          const paid = structuredClone(game.state);
          expect(() => p.activateAbility(source, "9K4etFOi4M-a3")).toThrow();
          expect(game.state).toEqual(paid);
          if (response !== "none") p.activate(response === "add" ? add : remove);
          game = restoreImbuedEntry(game);
          passEffectsStack(game);
          const expected =
            response === "remove"
              ? 1
              : response === "add"
                ? initial + 1
                : board === "printed"
                  ? 0
                  : 1;
          expect(game.player(actor).cards(pawnPiece, { zone: "field" })).toHaveLength(expected);
          expect(game.player(q.id).zone("field")).toEqual(otherField);
          for (const token of game.player(actor).cards(pawnPiece, { zone: "field" })) {
            expect(game.state.objects[token.objectId]!.controllerId).toBe(p.id);
            expect(game.state.objects[token.objectId]!.states.has("rested")).toBe(false);
          }
          game = restoreImbuedEntry(game);
          advanceToMain(game, p.id, game.state.turn.number);
          game.player(actor).activateAbility(source, "9K4etFOi4M-a3");
          passEffectsStack(game);
          expect(game.player(actor).cards(pawnPiece, { zone: "field" })).toHaveLength(expected);
          expect(game.state.stack).toHaveLength(0);
        });

/** @covers 9K4etFOi4M-a2 */
for (const chess of [false, true])
  it(`reveals the top card after Glimpse and takes only a Chessman, chessman=${chess}`, () => {
    const { game, p, object } = cardScenario(aliceWhimsMonarch, {
      phase: "materialize",
      champion: lineageTestChampion("Alice", 0),
      lineage: [lineageTestChampion("Alice", 1)],
      zones: {
        memory: copies(2),
        "material-deck": [aliceWhimsMonarch],
        "main-deck": [giantTortoise, goldenRook, woodlandSquirrels, marchOn],
      },
    });
    const deck = p.zone("main-deck"),
      ids = deck.map((c) => c.objectId),
      first = chess ? 1 : 0;
    p.materialize(aliceWhimsMonarch);
    passEffectsStack(game);
    expect(game.state.decision).toMatchObject({
      kind: "resolve-glimpse",
      cardIds: ids.slice(0, 3),
    });
    answerDecision(game, "resolve-glimpse", {
      kind: "reorder",
      top: [ids[first], ids[2]],
      bottom: [ids[1 - first]],
    });
    passEffectsStack(game);
    expect(game.state.eventHistory).toContainEqual(
      expect.objectContaining({ type: "card-revealed", objectId: ids[first] }),
    );
    expect(object(deck[first]!).zone).toBe(chess ? "hand" : "main-deck");
    expect(p.zone("main-deck").map((c) => c.objectId)).toEqual([
      ...(chess ? [] : [ids[0]]),
      ids[2],
      ids[3],
      ids[1 - first],
    ]);
  });

for (const actor of ["player-one", "player-two"] as const)
  for (const take of [true, false]) {
    it(`${actor}: Alice reveals the new top after Glimpse 3 and takes only a Chessman (take=${take})`, () => {
      const owner = {
        champion: lineageTestChampion("Alice", 0),
        lineage: [lineageTestChampion("Alice", 1)],
        preserveMainDeckOrder: true,
        zones: {
          "material-deck": [aliceWhimsMonarch],
          memory: glimpseDeck(2),
          "main-deck": [...glimpseDeck(2), goldenPawn, ...glimpseDeck(3)],
        },
      };
      const foe = { champion: lineageTestChampion("Foe", 0) };
      const game = GrandArchiveTestEngine.startFixture({
        phase: "materialize",
        ...(actor === "player-one"
          ? { playerOne: owner, playerTwo: foe }
          : { firstPlayer: "playerTwo", playerOne: foe, playerTwo: owner }),
      });
      const p = game.player(actor);
      p.materialize(aliceWhimsMonarch);
      passEffectsStack(game);
      expect(p.zone("hand")).toHaveLength(0);
      const restored = restoreImbuedEntry(game),
        q = restored.player(actor);
      const order = arrangeGlimpse(restored, actor, 3, take ? 1 : 0);
      passEffectsStack(restored);
      expect(order[0]!.definitionId === goldenPawn.canonicalId).toBe(take);
      expect(restored.state.eventHistory.filter((e) => e.type === "card-revealed")).toMatchObject([
        { objectId: order[0]!.objectId },
      ]);
      expect(q.zone("hand")).toEqual(take ? [order[0]] : []);
      expect(q.zone("main-deck")).toEqual(take ? order.slice(1) : order);
      expect(restored.state.stack).toHaveLength(0);
    });
  }
