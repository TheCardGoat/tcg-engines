import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { briarsSpindle } from "./briars-spindle.ts";
import { goldenPawn } from "../allies/golden-pawn.ts";
import { huntWeissKing } from "../allies/hunt-weiss-king.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";

/** @covers 9ooAGDhBj7-a1 */
for (const actor of ["p1", "p2"])
  for (const count of [0, 1, 3])
    for (const ownTurn of [false, true])
      it(`${actor}: Chessmen=${count}, own turn=${ownTurn}`, () => {
        const champion = enableAllTestElements(
          createClassBonusTestChampion(briarsSpindle, false, "activation-discount"),
        );
        const rest = entryConditionResponse("spindle-rest-all", {
          kind: "rest",
          subject: {
            kind: "each",
            collection: { zones: ["field"], filter: { kind: "type", oneOf: ["ALLY"] } },
          },
        });
        const owner = {
          champion,
          zones: {
            field: [
              briarsSpindle,
              woodlandSquirrels,
              ...Array.from({ length: count }, () => goldenPawn),
            ],
            hand: [rest],
          },
        };
        const foe = { champion, zones: { field: [goldenPawn, woodlandSquirrels] } };
        const first = ownTurn ? actor : actor === "p1" ? "p2" : "p1";
        let game = GrandArchiveTestEngine.startFixture({
          firstPlayer: first === "p1" ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
        });
        const p = game.player(actor),
          q = game.player(actor === "p1" ? "p2" : "p1"),
          source = p.card(briarsSpindle);
        if (!ownTurn) q.pass();
        p.activate(rest);
        passEffectsStack(game);
        if (!ownTurn) q.pass();
        const pawns = p.cards(goldenPawn, { zone: "field" });
        for (const pawn of pawns)
          expect(game.state.objects[pawn.objectId]!.states.has("rested")).toBe(true);
        if (ownTurn) {
          const before = structuredClone(game.state);
          expect(() => p.activateAbility(source, "9ooAGDhBj7-a1")).toThrow();
          expect(game.state).toEqual(before);
          return;
        }
        p.activateAbility(source, "9ooAGDhBj7-a1");
        expect(game.state.objects[source.objectId]!.zone).toBe("banishment");
        for (const pawn of pawns)
          expect(game.state.objects[pawn.objectId]!.states.has("rested")).toBe(true);
        game = restoreImbuedEntry(game);
        passEffectsStack(game);
        expect(game.state.decision).toBeNull();
        for (const pawn of pawns)
          expect(game.state.objects[pawn.objectId]!.states.has("rested")).toBe(false);
        for (const ref of [
          p.card(woodlandSquirrels),
          q.card(goldenPawn),
          q.card(woodlandSquirrels),
        ])
          expect(game.state.objects[ref.objectId]!.states.has("rested")).toBe(true);
        expect(game.state.stack).toHaveLength(0);
      });

/** @covers 9ooAGDhBj7-a2 */
for (const actor of ["p1", "p2"])
  for (const hasKing of [false, true])
    it(`${actor}: next Chessman discount requires a friendly King: ${hasKing}`, () => {
      const champion = enableAllTestElements(
        createClassBonusTestChampion(briarsSpindle, false, "activation-discount"),
      );
      const owner = {
        champion,
        zones: {
          field: [briarsSpindle, ...(hasKing ? [huntWeissKing] : [])],
          hand: [goldenPawn, goldenPawn, woodlandSquirrels, woodlandSquirrels, woodlandSquirrels],
        },
      };
      const foe = { champion, zones: { field: [huntWeissKing] } };
      const game = GrandArchiveTestEngine.startFixture({
        firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
        playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
        playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
      });
      const p = game.player(actor);
      const source = p.card(briarsSpindle);
      const before = structuredClone(game.state);
      if (!hasKing) {
        expect(() => p.activateAbility(source, "9ooAGDhBj7-a2")).toThrow();
        expect(game.state).toEqual(before);
        return;
      }
      p.activateAbility(source, "9ooAGDhBj7-a2");
      expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(true);
      passEffectsStack(game);
      // A non-Chessman activation does not consume the next matching discount.
      p.activate(p.cards(woodlandSquirrels, { zone: "hand" })[0]!, { reservePayment: [] });
      passEffectsStack(game);
      const pawn = p.cards(goldenPawn, { zone: "hand" })[0]!;
      p.activate(pawn, { reservePayment: [] });
      expect(p.zone("memory")).toHaveLength(0);
      passEffectsStack(game);
      const nextPawn = p.card(goldenPawn, { zone: "hand" });
      const payment = p.cards(woodlandSquirrels, { zone: "hand" }).map((c) => ({
        kind: "card" as const,
        cardId: c.objectId,
      }));
      const paidBefore = structuredClone(game.state);
      expect(() => p.activate(nextPawn, { reservePayment: [] })).toThrow();
      expect(game.state).toEqual(paidBefore);
      p.activate(nextPawn, { reservePayment: payment });
      expect(p.zone("memory")).toHaveLength(2);
    });

for (const actor of ["p1", "p2"])
  it(`${actor}: unused Chessman discount expires at end of turn`, () => {
    const champion = enableAllTestElements(
      createClassBonusTestChampion(briarsSpindle, false, "activation-discount"),
    );
    const deck = Array.from({ length: 8 }, () => woodlandSquirrels);
    const owner = {
      champion,
      zones: {
        field: [briarsSpindle, huntWeissKing],
        hand: [goldenPawn, woodlandSquirrels, woodlandSquirrels],
        "main-deck": deck,
      },
    };
    const foe = { champion, zones: { "main-deck": deck } };
    const game = GrandArchiveTestEngine.startFixture({
      firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
      playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
      playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
    });
    const p = game.player(actor);
    p.activateAbility(p.card(briarsSpindle), "9ooAGDhBj7-a2");
    passEffectsStack(game);
    advanceToMain(game, actor, game.state.turn.number);
    const pawn = p.card(goldenPawn, { zone: "hand" });
    const before = structuredClone(game.state);
    expect(() => p.activate(pawn, { reservePayment: [] })).toThrow();
    expect(game.state).toEqual(before);
    const payment = p
      .cards(woodlandSquirrels, { zone: "hand" })
      .slice(0, 2)
      .map((card) => ({
        kind: "card" as const,
        cardId: card.objectId,
      }));
    p.activate(pawn, { reservePayment: payment });
    expect(p.zone("memory")).toHaveLength(2);
  });
