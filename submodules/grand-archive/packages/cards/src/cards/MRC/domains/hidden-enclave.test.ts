import { describe, expect, it } from "vitest";
import { hiddenEnclave } from "./hidden-enclave.ts";
import { recollectionFixture } from "../../../testing/recollection-zones.ts";
import { advanceToRecollection } from "../../../testing/aging-potion.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";

/** @covers 1vk8ao8bki-a1 */
describe("Hidden Enclave — recollection actor mills", () => {
  for (const owner of ["p1", "p2"])
    for (const turn of ["p1", "p2"])
      for (const count of [0, 1, 4])
        it(`owner=${owner}, recollection=${turn}, deck=${count}`, () => {
          const { game, assertTrigger } = recollectionFixture(hiddenEnclave, owner, turn, count);
          const deck = [...game.player(turn).zone("main-deck")],
            other = turn === "p1" ? "p2" : "p1";
          const otherDeck = [...game.player(other).zone("main-deck")];
          advanceToRecollection(game, turn);
          assertTrigger("1vk8ao8bki-a1");
          expect(game.player(turn).zone("main-deck")).toEqual(deck);
          const copy = restoreImbuedEntry(game);
          for (const current of [game, copy]) {
            passEffectsStack(current);
            expect(current.player(turn).zone("main-deck")).toEqual(deck.slice(1));
            expect(current.player(turn).zone("graveyard")).toEqual(deck.slice(0, 1));
            expect(current.player(other).zone("main-deck")).toEqual(otherDeck);
            expect(current.player(other).zone("graveyard")).toHaveLength(0);
            expect(current.player(turn).zone("memory")).toHaveLength(1);
            expect(current.state.decision).toBeNull();
            expect(current.state.stack).toHaveLength(0);
            expect(current.waitState().kind).toBe("opportunity");
          }
          expect(copy.state).toEqual(game.state);
        });
  for (const response of ["draw", "negate", "remove"] as const)
    it(`resolves correctly after ${response} response`, () => {
      const { game, source, respond } = recollectionFixture(hiddenEnclave);
      const deck = [...game.player("p1").zone("main-deck")];
      advanceToRecollection(game, "p1");
      respond(
        response,
        response === "negate"
          ? game.state.stack[0]!.id
          : response === "remove"
            ? source.objectId
            : undefined,
      );
      passEffectsStack(game);
      const moved =
        response === "negate"
          ? []
          : deck.slice(response === "draw" ? 1 : 0, response === "draw" ? 2 : 1);
      expect(game.player("p1").zone("graveyard")).toEqual(moved);
      expect(game.player("p1").zone("main-deck")).toEqual(
        deck.slice(response === "draw" ? 2 : response === "negate" ? 0 : 1),
      );
      expect(game.state.stack).toHaveLength(0);
    });
});

import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { floodbloom } from "../../HVN/tokens/floodbloom.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { advanceToMain, answerDecision } from "../../../testing/decisions.ts";
for (const card of [hiddenEnclave, floodbloom])
  for (const owner of ["p1", "p2"])
    it(`${card.slug} does not trigger during the skipped first recollection for ${owner}`, () => {
      const champion = lineageTestChampion("First Turn", 0);
      const player = (id: string) => ({
        id,
        champion,
        hasTakenFirstTurn: id !== owner,
        zones: {
          field: id === owner ? [card] : [],
          memory: [woodlandSquirrels],
          "main-deck": [woodlandSquirrels, woodlandSquirrels, woodlandSquirrels],
        },
      });
      const game = GrandArchiveTestEngine.startFixture({
        firstPlayer: owner === "p1" ? "playerTwo" : "playerOne",
        playerOne: player("p1"),
        playerTwo: player("p2"),
      });
      const memory = [...game.player(owner).zone("memory")];
      advanceToMain(game, owner);
      expect(game.player(owner).zone("memory")).toEqual(memory);
      expect(game.player(owner).zone("graveyard")).toHaveLength(0);
      expect(game.player(owner).zone("banishment")).toHaveLength(0);
      expect(game.player(owner).zone("main-deck")).toHaveLength(2);
      expect(game.state.stack).toHaveLength(0);
    });
for (const last of ["1vk8ao8bki-a1", "4s1kmjeaks-a1"])
  it(`simultaneous recollection ordering puts ${last} on top and moves current deck cards`, () => {
    const champion = lineageTestChampion("Ordering", 0);
    const game = GrandArchiveTestEngine.startFixture({
      firstPlayer: "playerTwo",
      playerOne: {
        id: "p1",
        champion,
        zones: {
          field: [hiddenEnclave, floodbloom],
          "main-deck": Array.from({ length: 4 }, () => woodlandSquirrels),
        },
      },
      playerTwo: { id: "p2", champion, zones: { "main-deck": [woodlandSquirrels] } },
    });
    const deck = [...game.player("p1").zone("main-deck")];
    advanceToRecollection(game, "p1");
    expect(game.state.decision?.kind).toBe("order-triggered-abilities");
    const ordered = [...game.state.pendingTriggers].sort(
      (a, b) => Number(a.ability.id === last) - Number(b.ability.id === last),
    );
    answerDecision(
      game,
      "order-triggered-abilities",
      ordered.map((trigger) => trigger.id),
    );
    expect(game.state.stack.at(-1)).toMatchObject({
      kind: "triggered-ability",
      ability: { id: last },
    });
    const copy = restoreImbuedEntry(game);
    for (const current of [game, copy]) {
      passEffectsStack(current);
      expect(current.player("p1").zone("graveyard")).toEqual(
        last === "1vk8ao8bki-a1" ? deck.slice(0, 1) : deck.slice(2, 3),
      );
      expect(current.player("p1").zone("banishment")).toEqual(
        last === "1vk8ao8bki-a1" ? deck.slice(1, 3) : deck.slice(0, 2),
      );
      expect(current.player("p1").zone("main-deck")).toEqual(deck.slice(3));
      expect(current.state.stack).toHaveLength(0);
    }
    expect(copy.state).toEqual(game.state);
  });
