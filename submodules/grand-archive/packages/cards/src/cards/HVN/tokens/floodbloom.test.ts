import { describe, expect, it } from "vitest";
import { floodbloom } from "./floodbloom.ts";
import { recollectionFixture } from "../../../testing/recollection-zones.ts";
import { advanceToRecollection } from "../../../testing/aging-potion.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";

/** @covers 4s1kmjeaks-a1 */
describe("Floodbloom — mandatory top-deck banishment", () => {
  for (const owner of ["p1", "p2"])
    for (const count of [0, 1, 2, 4])
      it(`owner=${owner}, deck=${count}`, () => {
        const { game, p, q, assertTrigger } = recollectionFixture(floodbloom, owner, owner, count);
        const deck = [...p.zone("main-deck")],
          otherDeck = [...q.zone("main-deck")];
        advanceToRecollection(game, owner);
        assertTrigger("4s1kmjeaks-a1");
        expect(p.zone("main-deck")).toEqual(deck);
        const copy = restoreImbuedEntry(game);
        for (const current of [game, copy]) {
          passEffectsStack(current);
          expect(current.state.decision).toBeNull();
          expect(current.player(owner).zone("banishment")).toEqual(deck.slice(0, 2));
          expect(current.player(owner).zone("main-deck")).toEqual(deck.slice(2));
          expect(current.player(owner).zone("graveyard")).toHaveLength(0);
          expect(current.player(q.id).zone("main-deck")).toEqual(otherDeck);
          expect(current.player(owner).zone("memory")).toHaveLength(1);
          expect(current.state.stack).toHaveLength(0);
          expect(current.waitState().kind).toBe("opportunity");
        }
        expect(copy.state).toEqual(game.state);
      });
  for (const owner of ["p1", "p2"])
    it(`ignores the opponent's recollection for ${owner}`, () => {
      const turn = owner === "p1" ? "p2" : "p1",
        { game, p, q } = recollectionFixture(floodbloom, owner, turn);
      const deck = [...p.zone("main-deck")];
      advanceToRecollection(game, turn);
      expect(game.state.stack).toHaveLength(0);
      expect(p.zone("main-deck")).toEqual(deck);
      expect(q.zone("banishment")).toHaveLength(0);
    });
  for (const response of ["draw", "negate", "remove"] as const)
    it(`resolves correctly after ${response} response`, () => {
      const { game, source, respond } = recollectionFixture(floodbloom);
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
      expect(game.player("p1").zone("banishment")).toEqual(
        response === "negate"
          ? []
          : deck.slice(response === "draw" ? 1 : 0, response === "draw" ? 3 : 2),
      );
      expect(game.player("p1").zone("main-deck")).toEqual(
        deck.slice(response === "draw" ? 3 : response === "negate" ? 0 : 2),
      );
      if (response === "remove") expect(game.state.objects[source.objectId]).toBeUndefined();
      expect(game.state.stack).toHaveLength(0);
      expect(game.state.decision).toBeNull();
    });
});
