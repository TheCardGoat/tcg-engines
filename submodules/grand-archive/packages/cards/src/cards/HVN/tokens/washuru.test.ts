import { describe, expect, it } from "vitest";
import { washuru } from "./washuru.ts";
import { recollectionFixture } from "../../../testing/recollection-zones.ts";
import { advanceToRecollection } from "../../../testing/aging-potion.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";

/** @covers k5iv040vcq-a1 */
describe("Washuru — choose own graveyard card during recollection", () => {
  for (const owner of ["p1", "p2"])
    for (const count of [0, 1, 3])
      it(`owner=${owner}, graveyard=${count}`, () => {
        const { game, p, q, assertTrigger } = recollectionFixture(washuru, owner, owner, 4, count);
        const grave = [...p.zone("graveyard")],
          otherGrave = [...q.zone("graveyard")];
        advanceToRecollection(game, owner);
        assertTrigger("k5iv040vcq-a1");
        expect(p.zone("graveyard")).toEqual(grave);
        passEffectsStack(game);
        if (count > 1)
          expect(game.state.decision).toMatchObject({
            kind: "resolve-effect-choice",
            playerId: owner,
          });
        const copy = restoreImbuedEntry(game);
        for (const current of [game, copy]) {
          if (current.state.decision?.kind === "resolve-effect-choice") {
            const decision = current.state.decision,
              before = current.state;
            if (count)
              for (const invalid of [
                [],
                [otherGrave[0]!.objectId],
                [grave[0]!.objectId, grave[0]!.objectId],
                [current.player(owner).zone("memory")[0]!.objectId],
              ]) {
                expect(() => answerDecision(current, "resolve-effect-choice", invalid)).toThrow();
                expect(current.state).toEqual(before);
              }
            expect(() =>
              current.player(q.id).execute({
                move: "answer-decision",
                decisionId: decision.id,
                stateVersion: decision.stateVersion,
                answer: grave.slice(-1).map((ref) => ref.objectId),
              }),
            ).toThrow();
            expect(current.state).toEqual(before);
            answerDecision(
              current,
              "resolve-effect-choice",
              grave.slice(-1).map((ref) => ref.objectId),
            );
          }
          passEffectsStack(current);
          expect(current.player(owner).zone("banishment")).toEqual(grave.slice(-1));
          expect(current.player(owner).zone("graveyard")).toEqual(count ? grave.slice(0, -1) : []);
          expect(current.player(q.id).zone("graveyard")).toEqual(otherGrave);
          expect(current.player(owner).zone("memory")).toHaveLength(1);
          expect(current.state.stack).toHaveLength(0);
          expect(current.state.decision).toBeNull();
        }
        expect(copy.state).toEqual(game.state);
      });
  for (const owner of ["p1", "p2"])
    it(`ignores opponent recollection for ${owner}`, () => {
      const turn = owner === "p1" ? "p2" : "p1",
        { game, p } = recollectionFixture(washuru, owner, turn, 4, 3);
      const grave = [...p.zone("graveyard")];
      advanceToRecollection(game, turn);
      expect(game.state.stack).toHaveLength(0);
      expect(p.zone("graveyard")).toEqual(grave);
      expect(p.zone("banishment")).toHaveLength(0);
    });
  for (const response of ["negate", "remove"] as const)
    it(`handles ${response} before resolution`, () => {
      const { game, p, source, respond } = recollectionFixture(washuru, "p1", "p1", 4, 3);
      const grave = [...p.zone("graveyard")];
      advanceToRecollection(game, "p1");
      respond(response, response === "negate" ? game.state.stack[0]!.id : source.objectId);
      passEffectsStack(game);
      if (response === "remove") {
        expect(game.state.objects[source.objectId]).toBeUndefined();
        expect(game.state.decision).toMatchObject({
          kind: "resolve-effect-choice",
          playerId: "p1",
        });
        answerDecision(game, "resolve-effect-choice", [grave[1]!.objectId]);
      }
      expect(p.zone("banishment")).toEqual(response === "remove" ? [grave[1]!] : []);
      expect(p.zone("graveyard")).toEqual(response === "remove" ? [grave[0]!, grave[2]!] : grave);
      expect(game.state.stack).toHaveLength(0);
    });
});

import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { enableAllTestElements } from "../../../testing/class-bonus-test-champion.ts";
import { resolveEntryTop } from "../../../testing/imbued-entry.ts";
import { tombSweep } from "../../P26/actions/tomb-sweep.ts";
import { reclaim } from "../../DOA/actions/reclaim.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
for (const owner of ["p1", "p2"])
  for (const count of [1, 3])
    it(`rechecks graveyard after actual Tomb Sweep response for ${owner}, old cards=${count}`, () => {
      const champion = enableAllTestElements(lineageTestChampion("Recollection response", 0));
      const player = (id: string) => ({
        id,
        champion,
        zones: {
          field: id === owner ? [washuru] : [],
          graveyard: Array.from({ length: count }, () => reclaim),
          hand: [tombSweep, woodlandSquirrels, woodlandSquirrels],
          "main-deck": [woodlandSquirrels, woodlandSquirrels],
        },
      });
      const game = GrandArchiveTestEngine.startFixture({
        firstPlayer: owner === "p1" ? "playerTwo" : "playerOne",
        playerOne: player("p1"),
        playerTwo: player("p2"),
      });
      const p = game.player(owner),
        old = p.cards(reclaim, { zone: "graveyard" }),
        response = p.card(tombSweep);
      advanceToRecollection(game, owner);
      p.activate(response, {
        targets: { "target-card": [old[0]!.objectId] },
        reservePayment: p
          .cards(woodlandSquirrels, { zone: "hand" })
          .map((ref) => ({ kind: "card", cardId: ref.objectId })),
      });
      resolveEntryTop(game);
      expect(game.state.objects[response.objectId]?.zone).toBe("graveyard");
      expect(game.state.objects[old[0]!.objectId]?.zone).toBe("banishment");
      const copy = restoreImbuedEntry(game);
      for (const current of [game, copy]) {
        passEffectsStack(current);
        if (current.state.decision?.kind === "resolve-effect-choice") {
          const before = current.state;
          expect(() =>
            answerDecision(current, "resolve-effect-choice", [old[0]!.objectId]),
          ).toThrow();
          expect(current.state).toEqual(before);
          answerDecision(current, "resolve-effect-choice", [response.objectId]);
        }
        expect(
          current
            .player(owner)
            .zone("banishment")
            .map((ref) => ref.objectId),
        ).toEqual([old[0]!.objectId, response.objectId]);
        expect(current.player(owner).cards(reclaim, { zone: "graveyard" })).toEqual(old.slice(1));
        expect(current.state.stack).toHaveLength(0);
        expect(current.state.decision).toBeNull();
      }
      expect(copy.state).toEqual(game.state);
    });
