import { describe } from "vitest";

import { proveClassBonusActivationDiscount } from "../../../testing/class-bonus-activation-discount.ts";
import { acquiescingRejection } from "./acquiescing-rejection.ts";

/** @covers qwtprd5b5r-a1 */
describe("Acquiescing Rejection — Class Bonus activation discount", () => {
  proveClassBonusActivationDiscount({
    card: acquiescingRejection,
    discount: 1,
    preparation: "stack-target",
  });
});

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { multiplayerStackFixture } from "../../../testing/multiplayer-stack-fixture.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";

/** @covers qwtprd5b5r-a2 */
for (const actor of ["p1", "p2", "p3"])
  for (const index of [0, 1])
    for (const accept of [false, true])
      it(`${actor}: counters opponent ${index}, draw alternative=${accept}`, () => {
        const fixture = multiplayerStackFixture(acquiescingRejection, actor);
        let game = fixture.game;
        const selected = fixture.pending.find(
          (entry) => entry.playerId === fixture.opponents[index],
        )!;
        const payment = game
          .player(actor)
          .cards(fixture.probe, { zone: "hand" })
          .slice(0, 4)
          .map((ref) => ({ kind: "card" as const, cardId: ref.objectId }));
        const own = fixture.pending.find((entry) => entry.playerId === actor)!;
        for (const targets of [[], [selected.stackId, selected.stackId], [own.stackId]]) {
          const before = game.state;
          expect(() =>
            game.player(actor).activate(acquiescingRejection, {
              reservePayment: payment,
              targets: { "target-activation": targets },
            }),
          ).toThrow();
          expect(game.state).toEqual(before);
        }
        game.player(actor).activate(acquiescingRejection, {
          reservePayment: payment,
          targets: { "target-activation": [selected.stackId] },
        });
        passEffectsStack(game);
        expect(game.state.decision).toMatchObject({
          kind: "resolve-optional-effect",
          playerId: selected.playerId,
        });
        const hand = game.player(actor).zone("hand").length;
        game = GrandArchiveTestEngine.fromState(
          game.program,
          restoreGrandArchiveMatchSnapshot(
            game.program,
            JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
          ),
        );
        const decision = game.state.decision!;
        const before = game.state;
        expect(
          game.player(actor).tryExecute({
            move: "answer-decision",
            decisionId: decision.id,
            stateVersion: decision.stateVersion,
            answer: accept,
          }).ok,
        ).toBe(false);
        expect(game.state).toEqual(before);
        answerDecision(game, "resolve-optional-effect", accept);
        passEffectsStack(game);
        expect(game.player(actor).zone("hand")).toHaveLength(hand + (accept ? 2 : 0));
        for (const entry of fixture.pending) {
          expect(game.state.objects[entry.cardId]!.zone).toBe(
            entry === selected && !accept ? "banishment" : "graveyard",
          );
          expect(
            game.state.objects[game.player(entry.playerId).card(fixture.champion).objectId]!
              .counters["named:resolved-probe"] ?? 0,
          ).toBe(entry === selected && !accept ? 0 : 1);
        }
      });
