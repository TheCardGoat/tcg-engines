import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { purifyingThurible } from "./purifying-thurible.ts";

/** @covers LeyUk5auEP-a1 */
for (const actor of ["p1", "p2"])
  for (const x of [0, 2, 3, 4])
    it(`${actor}: opponent chooses ${x} graveyard cards; draw threshold is three`, () => {
      const champion = enableAllTestElements(
        createClassBonusTestChampion(purifyingThurible, false, "activation-discount"),
      );
      const owner = {
        champion,
        zones: {
          field: [purifyingThurible],
          hand: Array.from({ length: 4 }, () => woodlandSquirrels),
          "main-deck": [woodlandSquirrels, woodlandSquirrels],
          graveyard: [woodlandSquirrels],
        },
      };
      const foe = {
        champion,
        zones: { graveyard: Array.from({ length: 5 }, () => woodlandSquirrels) },
      };
      const game = GrandArchiveTestEngine.startFixture({
        firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
        playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
        playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
      });
      const p = game.player(actor),
        q = game.player(actor === "p1" ? "p2" : "p1");
      const source = p.card(purifyingThurible);
      const graveyard = q.zone("graveyard");
      const drawn = p.zone("main-deck")[0]!;
      const payment = p
        .cards(woodlandSquirrels, { zone: "hand" })
        .slice(0, x)
        .map((card) => ({ kind: "card" as const, cardId: card.objectId }));
      const options = {
        variables: { X: x },
        reservePayment: payment,
        targets: { "target-opponent": [q.id] },
      };
      const before = structuredClone(game.state);
      expect(() =>
        p.activateAbility(source, "LeyUk5auEP-a1", {
          ...options,
          targets: { "target-opponent": [p.id] },
        }),
      ).toThrow();
      expect(game.state).toEqual(before);
      if (x > 0) {
        expect(() =>
          p.activateAbility(source, "LeyUk5auEP-a1", {
            ...options,
            reservePayment: payment.slice(1),
          }),
        ).toThrow();
        expect(game.state).toEqual(before);
      }
      p.activateAbility(source, "LeyUk5auEP-a1", options);
      expect(game.state.objects[source.objectId]!.zone).toBe("banishment");
      expect(p.zone("memory")).toHaveLength(x);
      passEffectsStack(game);
      if (x > 0) {
        expect(game.state.decision).toMatchObject({
          kind: "resolve-effect-choice",
          playerId: q.id,
        });
        const chosen = graveyard.slice(0, x).map((card) => card.objectId);
        const decision = game.state.decision!;
        const beforeChoice = structuredClone(game.state);
        expect(() =>
          p.execute({
            move: "answer-decision",
            decisionId: decision.id,
            stateVersion: decision.stateVersion,
            answer: chosen,
          }),
        ).toThrow();
        expect(game.state).toEqual(beforeChoice);
        if (x > 1) {
          expect(() =>
            answerDecision(game, "resolve-effect-choice", Array(x).fill(chosen[0])),
          ).toThrow();
          expect(game.state).toEqual(beforeChoice);
        }
        answerDecision(game, "resolve-effect-choice", chosen);
        passEffectsStack(game);
        expect(q.zone("banishment").map((card) => card.objectId)).toEqual(chosen);
      }
      expect(q.zone("graveyard")).toHaveLength(5 - x);
      expect(p.zone("graveyard")).toHaveLength(1);
      expect(p.zone("memory")).toHaveLength(x + (x >= 3 ? 1 : 0));
      if (x >= 3) expect(p.zone("memory").map((card) => card.objectId)).toContain(drawn.objectId);
      else expect(p.zone("main-deck")[0]).toEqual(drawn);
    });
