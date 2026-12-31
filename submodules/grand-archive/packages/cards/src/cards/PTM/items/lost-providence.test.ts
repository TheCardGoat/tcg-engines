import { describe, expect, it } from "vitest";

import { proveKeywordGroup } from "../../../testing/keyword-group.ts";
import { lostProvidence } from "./lost-providence.ts";

/** @covers DNbIpzVgde-a1 */
describe("Lost Providence — printed keywords", () => {
  proveKeywordGroup({
    card: lostProvidence,
    keywords: [
      {
        name: "divine-relic",
      },
      {
        name: "hindered",
      },
    ],
  });
});

import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  listGrandArchiveCardActivationOrigins,
  previewGrandArchiveCardActivation,
} from "@tcg/grand-archive-engine/simulator";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { passEffectsStack, advanceToMain, answerDecision } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { crimsonRupture } from "../../RDO/actions/crimson-rupture.ts";
function fixture(actor = "p1", materialize = false) {
  const champion = enableAllTestElements(
    createClassBonusTestChampion(lostProvidence, false, "activation-discount"),
  );
  const player = (id: string) => ({
    id,
    champion,
    zones: {
      "material-deck": [lostProvidence],
      hand: [crimsonRupture, ...Array.from({ length: 5 }, () => woodlandSquirrels)],
      "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
    },
  });
  const game = GrandArchiveTestEngine.startFixture({
    firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
    phase: materialize ? "materialize" : "main",
    playerOne: player("p1"),
    playerTwo: player("p2"),
  });
  const p = game.player(actor),
    source = p.card(lostProvidence);
  return { game, p, source };
}
/** @covers DNbIpzVgde-a2 */
describe("Lost Providence — only material-deck activation grants ephemeral entry", () => {
  for (const actor of ["p1", "p2"])
    for (const materialize of [false, true])
      it(`${actor}: ${materialize ? "materialization" : "activation"} and destruction`, () => {
        const { game, p, source } = fixture(actor, materialize);
        const command = materialize
          ? { move: "materialize" as const, cardId: source.objectId }
          : { move: "activate-card" as const, cardId: source.objectId };
        if (command.move === "activate-card") {
          const before = structuredClone(game.state);
          expect(
            listGrandArchiveCardActivationOrigins(game.program, game.state, p.id).some(
              (o) => o.command.cardId === source.objectId,
            ),
          ).toBe(true);
          const preview = previewGrandArchiveCardActivation(game.program, game.state, {
            playerId: p.id,
            expectedStateVersion: game.state.stateVersion,
            command,
          });
          expect(preview.status, JSON.stringify(preview)).toBe("ready");
          expect(game.state).toEqual(before);
        }
        p.execute(command);
        expect(game.state.objects[source.objectId]?.zone).toBe("effects-stack");
        // The printed instruction changes field entry, not the card activation itself.
        expect(game.state.objects[source.objectId]!.states.has("ephemeral")).toBe(false);
        const copy = restoreImbuedEntry(game);
        for (const current of [game, copy]) {
          passEffectsStack(current);
          expect(current.state.objects[source.objectId]?.zone).toBe("field");
          expect(current.state.objects[source.objectId]!.states.has("ephemeral")).toBe(
            !materialize,
          );
          expect(current.state.objects[source.objectId]!.states.has("rested")).toBe(true);
          advanceToMain(current, actor);
          const player = current.player(actor);
          player.activate(crimsonRupture, {
            targets: { "target-1": [source.objectId] },
            reservePayment: player
              .cards(woodlandSquirrels, { zone: "hand" })
              .slice(0, 3)
              .map((c) => ({ kind: "card", cardId: c.objectId })),
          });
          passEffectsStack(current);
          if (!materialize) {
            const decision = current.state.decision;
            if (decision?.kind !== "choose-replacement")
              throw new Error("Expected Regalia / ephemeral replacement choice");
            expect(decision.playerId).toBe(actor);
            expect(decision.candidateIds).toHaveLength(2);
            answerDecision(
              current,
              "choose-replacement",
              decision.candidateIds[actor === "p1" ? 0 : 1],
            );
            passEffectsStack(current);
          }
          expect(current.state.decision).toBeNull();
          expect(current.state.objects[source.objectId]?.zone).toBe("banishment");
        }
        expect(copy.state).toEqual(game.state);
      });
  it("cannot activate another player's card or ignore slow timing", () => {
    const { game, p, source } = fixture();
    const before = structuredClone(game.state);
    expect(() => p.activate(game.player("p2").card(lostProvidence))).toThrow();
    expect(game.state).toEqual(before);
    advanceToMain(game, "p2");
    game.player("p2").pass();
    const opposing = structuredClone(game.state);
    expect(() => p.activate(source)).toThrow();
    expect(game.state).toEqual(opposing);
  });
});
/** @covers DNbIpzVgde-a3 */
describe("Lost Providence — REST and banish cost, then draw", () => {
  for (const actor of ["p1", "p2"])
    for (const materialize of [false, true])
      it(`${actor}: pays on field after waking; ephemeral=${!materialize}`, () => {
        const { game, p, source } = fixture(actor, materialize);
        p.execute({ move: materialize ? "materialize" : "activate-card", cardId: source.objectId });
        passEffectsStack(game);
        const rested = structuredClone(game.state);
        expect(() => p.activateAbility(source, "DNbIpzVgde-a3")).toThrow();
        expect(game.state).toEqual(rested);
        const turn = game.state.turn.number;
        advanceToMain(game, actor, turn);
        expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(false);
        expect(game.state.objects[source.objectId]!.states.has("ephemeral")).toBe(!materialize);
        const hand = p.cards(woodlandSquirrels, { zone: "hand" }).length;
        const before = structuredClone(game.state);
        expect(() =>
          game.player(actor === "p1" ? "p2" : "p1").activateAbility(source, "DNbIpzVgde-a3"),
        ).toThrow();
        expect(game.state).toEqual(before);
        p.activateAbility(source, "DNbIpzVgde-a3");
        expect(game.state.objects[source.objectId]?.zone).toBe("banishment");
        expect(p.cards(woodlandSquirrels, { zone: "hand" })).toHaveLength(hand);
        const copy = restoreImbuedEntry(game);
        for (const current of [game, copy]) {
          passEffectsStack(current);
          expect(current.player(actor).cards(woodlandSquirrels, { zone: "hand" })).toHaveLength(
            hand + 1,
          );
          const used = structuredClone(current.state);
          expect(() => current.player(actor).activateAbility(source, "DNbIpzVgde-a3")).toThrow();
          expect(current.state).toEqual(used);
        }
        expect(copy.state).toEqual(game.state);
      });
});
