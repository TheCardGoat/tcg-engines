import { expect, it } from "vitest";
import {
  facetTheForgotten,
  merlinMemoriteVassal,
  merlinAmethystsGlow,
  merlinBrilliantVestige,
  spiritOfFire,
  spiritOfWind,
  reclaim,
  woodlandSquirrels,
} from "@tcg/grand-archive-cards";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  GrandArchiveMatchRuntime,
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { INTERACTION_PROTOCOL_VERSION, buildInteractionSubmission } from "@tcg/protocol";
import { GrandArchiveServerEngine } from "./server-engine.ts";
import { grandArchivePreviewView } from "./interaction-preview.ts";
import { commandForGrandArchiveSubmission } from "./interaction.ts";

for (const actor of ["p1", "p2"]) {
  for (const hasAlly of [false, true]) {
    it(`${actor}: native Facet activation can decline with legal targets ${hasAlly}`, () => {
      const other = actor === "p1" ? "p2" : "p1";
      const game = GrandArchiveTestEngine.startFixture({
        playerOne: {
          id: actor,
          champion: spiritOfFire,
          lineage: [merlinMemoriteVassal, merlinAmethystsGlow, merlinBrilliantVestige],
          zones: {
            field: hasAlly ? [woodlandSquirrels] : [],
            hand: [facetTheForgotten, ...Array.from({ length: 5 }, () => woodlandSquirrels)],
          },
        },
        playerTwo: {
          id: other,
          champion: spiritOfWind,
          zones: {
            memory: [reclaim],
            field: [woodlandSquirrels],
            hand: [reclaim, woodlandSquirrels, woodlandSquirrels],
          },
        },
      });
      const p = game.player(actor),
        q = game.player(other);
      const passStack = () => {
        for (let n = 0; game.state.stack.length && !game.state.decision && n < 12; n++) {
          const wait = game.waitState();
          if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
          game.player(wait.playerId).pass();
        }
      };
      const answer = (value: unknown) => {
        const decision = game.state.decision;
        if (!decision) throw new Error("Expected decision");
        p.execute({
          move: "answer-decision",
          decisionId: decision.id,
          stateVersion: decision.stateVersion,
          answer: value,
        });
      };
      p.activate(facetTheForgotten, {
        reservePayment: p
          .cards(woodlandSquirrels, { zone: "hand" })
          .map((card) => ({ kind: "card", cardId: card.objectId })),
      });
      passStack();
      answer({ targets: { "target-opponent": [q.id] } });
      passStack();
      const selected = q.card(reclaim, { zone: "memory" }).objectId;
      answer([selected]);
      answer(true);
      const state = restoreGrandArchiveMatchSnapshot(
        game.program,
        JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
      );
      const server = new GrandArchiveServerEngine(
        game.program,
        new GrandArchiveMatchRuntime(game.program, state),
      );
      const decision = server.runtime.state.decision;
      expect(decision).toMatchObject({ kind: "announce-effect-activation", mayDecline: true });
      if (!decision) throw new Error("Expected activation decision");
      const request = {
        protocolVersion: INTERACTION_PROTOCOL_VERSION,
        stateVersion: server.getStateID(),
        actionId: `grand-archive:decision:${decision.id}`,
      } as const;
      const before = structuredClone(server.runtime.state);
      const ready = server.previewInteraction(actor, {
        ...request,
        values: { "effect-activation": false },
      });
      if (ready.status !== "ready") throw new Error(JSON.stringify(ready));
      expect(server.runtime.state).toEqual(before);
      expect(
        server.previewInteraction(other, {
          ...request,
          values: { "effect-activation": false },
        }).status,
      ).toBe("unavailable");
      const submission = buildInteractionSubmission({
        view: grandArchivePreviewView(actor, ready),
        action: ready.action,
        values: ready.values,
        correlationId: "facet-decline",
      });
      expect(
        commandForGrandArchiveSubmission(server.runtime, actor, submission)?.command,
      ).toMatchObject({ move: "answer-decision", answer: false });
      expect(
        server.submitInteraction(actor, submission, {
          gameId: "facet-decline",
          sourceAuthority: "server",
        }).success,
      ).toBe(true);
      expect(
        server.submitInteraction(actor, submission, {
          gameId: "facet-decline",
          sourceAuthority: "server",
        }).success,
      ).toBe(false);
      expect(server.runtime.state.decision).toBeNull();
      expect(server.runtime.state.stack).toHaveLength(0);
      expect(server.runtime.state.objects[selected]?.zone).toBe("memory");
      const completed = GrandArchiveTestEngine.fromState(game.program, server.runtime.state);
      if (completed.state.opportunity?.holderId !== q.id) completed.player(actor).pass();
      const opponent = completed.player(other);
      expect(
        opponent.tryExecute({
          move: "activate-card",
          cardId: opponent.card(reclaim, { zone: "hand" }).objectId,
          targets: { "target-1": [opponent.card(woodlandSquirrels, { zone: "field" }).objectId] },
          reservePayment: opponent
            .cards(woodlandSquirrels, { zone: "hand" })
            .map((card) => ({ kind: "card", cardId: card.objectId })),
        }).ok,
      ).toBe(true);
    });
  }
}
