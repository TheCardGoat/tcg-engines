import { expect, it } from "vitest";
import {
  slimeCalling,
  limitlessSlime,
  silvieWildsWhisperer,
  spiritOfWind,
  woodlandSquirrels,
} from "@tcg/grand-archive-cards";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  GrandArchiveMatchRuntime,
  projectGrandArchiveViewerState,
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import {
  INTERACTION_PROTOCOL_VERSION,
  InteractionPreviewResult,
  buildInteractionSubmission,
} from "@tcg/protocol";
import { GrandArchiveServerEngine } from "./server-engine.ts";
import { grandArchivePreviewView } from "./interaction-preview.ts";
import { commandForGrandArchiveSubmission } from "./interaction.ts";

it.each([
  { actor: "p1", declineSecond: false },
  { actor: "p2", declineSecond: false },
  { actor: "p1", declineSecond: true },
  { actor: "p2", declineSecond: true },
])(
  "$actor: native Slime Calling payment and remainder, decline second=$declineSecond",
  ({ actor, declineSecond }) => {
    const other = actor === "p1" ? "p2" : "p1";
    const game = GrandArchiveTestEngine.startFixture({
      firstPlayer: "playerTwo",
      playerOne: {
        id: actor,
        champion: spiritOfWind,
        lineage: [silvieWildsWhisperer],
        preserveMainDeckOrder: true,
        zones: {
          hand: [slimeCalling, ...Array.from({ length: 16 }, () => woodlandSquirrels)],
          "main-deck": [
            limitlessSlime,
            limitlessSlime,
            woodlandSquirrels,
            woodlandSquirrels,
            woodlandSquirrels,
            woodlandSquirrels,
          ],
        },
      },
      playerTwo: { id: other, champion: spiritOfWind },
    });
    for (let n = 0; n < 40; n++) {
      const wait = game.waitState();
      if (
        game.state.turn.phase === "end" &&
        game.state.turn.playerId === other &&
        wait.kind === "opportunity" &&
        wait.playerId === actor
      )
        break;
      if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
      game.player(wait.playerId).pass();
    }
    const p = game.player(actor);
    const originalDeck = p.zone("main-deck").map((ref) => ref.objectId);
    const reserves = p.cards(woodlandSquirrels, { zone: "hand" }).map((ref) => ref.objectId);
    p.activate(slimeCalling, {
      reservePayment: reserves.slice(0, 2).map((cardId) => ({ kind: "card", cardId })),
    });
    for (let n = 0; !game.state.decision && n < 8; n++) {
      const wait = game.waitState();
      if (wait.kind !== "opportunity") throw new Error("Expected Opportunity");
      game.player(wait.playerId).pass();
    }
    const choice = game.state.decision;
    if (choice?.kind !== "resolve-effect-choice")
      throw new Error(`Expected slime selection, got ${choice?.kind}`);
    const selected = p.cards(limitlessSlime, { zone: "main-deck" }).map((ref) => ref.objectId);
    expect(selected).toHaveLength(2);
    p.execute({
      move: "answer-decision",
      decisionId: choice.id,
      stateVersion: choice.stateVersion,
      answer: selected,
    });
    const state = restoreGrandArchiveMatchSnapshot(
      game.program,
      JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
    );
    const server = new GrandArchiveServerEngine(
      game.program,
      new GrandArchiveMatchRuntime(game.program, state),
    );
    for (let index = 0; index < 2; index++) {
      const optional = server.runtime.state.decision;
      expect(optional?.kind).toBe("resolve-optional-effect");
      const view = server.getInteractionView(actor);
      const action = view.actions.find(
        (candidate) => candidate.id === `grand-archive:decision:${optional?.id}`,
      );
      const input = action?.inputs.find((candidate) => candidate.kind === "boolean");
      if (!action || !input) throw new Error("Expected optional activation form");
      const confirmation = buildInteractionSubmission({
        view,
        action,
        values: { [input.id]: true },
        correlationId: `slime-confirm-${index}`,
      });
      expect(
        server.submitInteraction(actor, confirmation, {
          gameId: "slime-calling",
          sourceAuthority: "server",
        }).success,
      ).toBe(true);
      const decision = server.runtime.state.decision;
      if (decision?.kind !== "announce-effect-activation")
        throw new Error(
          `Expected activation after ${choice.selection.id} at ${index}, got ${JSON.stringify(decision)}`,
        );
      const projected = projectGrandArchiveViewerState(
        server.runtime.program,
        server.runtime.state,
        p.id,
      );
      const deck = projected.players.find((player) => player.id === p.id)!.zones["main-deck"];
      if (deck.visibility !== "hidden") throw new Error("Expected hidden deck");
      expect(deck.revealedObjects.map((card) => card.id)).toEqual([decision.cardId]);
      const opposing = projectGrandArchiveViewerState(
        server.runtime.program,
        server.runtime.state,
        game.player(other).id,
      );
      const hidden = opposing.players.find((player) => player.id === p.id)!.zones["main-deck"];
      if (hidden.visibility !== "hidden") throw new Error("Expected opponent hidden deck");
      expect(hidden.revealedObjects).toEqual([]);
      const actionId = `grand-archive:decision:${decision.id}`;
      const diagnostic = server.previewInteraction(actor, {
        protocolVersion: INTERACTION_PROTOCOL_VERSION,
        stateVersion: server.getStateID(),
        actionId,
        values: {},
      });
      if (diagnostic.status === "unavailable") throw new Error(diagnostic.message);
      expect(
        server.getInteractionView(actor).actions.find((action) => action.id === actionId),
      ).toMatchObject({ requiresPreview: true });
      const request = {
        protocolVersion: INTERACTION_PROTOCOL_VERSION,
        stateVersion: server.getStateID(),
        actionId,
      } as const;
      if (declineSecond && index === 1) {
        const before = structuredClone(server.runtime.state);
        const ready = server.previewInteraction(actor, {
          ...request,
          values: { "effect-activation": false },
        });
        if (ready.status !== "ready") throw new Error(JSON.stringify(ready));
        expect(server.runtime.state).toEqual(before);
        expect(
          server.previewInteraction(other, { ...request, values: { "effect-activation": false } })
            .status,
        ).toBe("unavailable");
        const submission = buildInteractionSubmission({
          view: grandArchivePreviewView(actor, ready),
          action: ready.action,
          values: ready.values,
          correlationId: "slime-decline",
        });
        expect(
          commandForGrandArchiveSubmission(server.runtime, actor, submission)?.command,
        ).toMatchObject({ answer: false });
        expect(
          server.submitInteraction(actor, submission, {
            gameId: "slime-calling",
            sourceAuthority: "server",
          }).success,
        ).toBe(true);
        expect(
          server.submitInteraction(actor, submission, {
            gameId: "slime-calling",
            sourceAuthority: "server",
          }).success,
        ).toBe(false);
        expect(server.runtime.state.objects[decision.cardId]?.zone).toBe("main-deck");
        continue;
      }
      const initial = server.previewInteraction(actor, {
        ...request,
        values: { "effect-activation": true },
      });
      expect(InteractionPreviewResult.safeParse(initial).success).toBe(true);
      if (initial.status === "unavailable") throw new Error(initial.message);
      expect(initial.action.inputs.at(-1)).toMatchObject({
        kind: "option-selection",
        id: "payment:reserve:0",
        min: 2,
        max: 2,
      });
      const paymentIds = reserves.slice(-4 + index * 2, index === 0 ? -2 : undefined);
      const values = {
        "effect-activation": true,
        "payment:reserve:0": paymentIds.map((id) => `card:${id}`),
      };
      const before = structuredClone(server.runtime.state);
      const ready = server.previewInteraction(actor, { ...request, values });
      if (ready.status !== "ready") throw new Error(JSON.stringify(ready));
      expect(server.previewInteraction(other, { ...request, values }).status).toBe("unavailable");
      expect(server.runtime.state).toEqual(before);
      const submission = buildInteractionSubmission({
        view: grandArchivePreviewView(actor, ready),
        action: ready.action,
        values: ready.values,
        correlationId: `slime-${index}`,
      });
      expect(
        commandForGrandArchiveSubmission(server.runtime, actor, submission)?.command,
      ).toMatchObject({
        move: "answer-decision",
        decisionId: decision.id,
        answer: { reservePayment: paymentIds.map((cardId) => ({ kind: "card", cardId })) },
      });
      expect(
        server.submitInteraction(actor, submission, {
          gameId: "slime-calling",
          sourceAuthority: "server",
        }).success,
      ).toBe(true);
      expect(server.runtime.state.objects[decision.cardId]?.zone).toBe("effects-stack");
      expect(
        server.submitInteraction(actor, submission, {
          gameId: "slime-calling",
          sourceAuthority: "server",
        }).success,
      ).toBe(false);
    }
    expect(server.runtime.state.zones[p.id].memory).toHaveLength(declineSecond ? 4 : 6);
    expect(
      selected.every(
        (id, index) =>
          server.runtime.state.objects[id]?.zone ===
          (declineSecond && index === 1 ? "main-deck" : "effects-stack"),
      ),
    ).toBe(true);
    const completed = GrandArchiveTestEngine.fromState(game.program, server.runtime.state);
    const ordering = completed.state.decision;
    if (ordering?.kind !== "resolve-effect-choice" || !ordering.selection.ordered)
      throw new Error("Expected remaining-card ordering");
    const bottom = originalDeck.slice(declineSecond ? 1 : 2, 4).reverse();
    completed.player(actor).execute({
      move: "answer-decision",
      decisionId: ordering.id,
      stateVersion: ordering.stateVersion,
      answer: bottom,
    });
    for (let n = 0; completed.state.stack.length && n < 16; n++) {
      const wait = completed.waitState();
      if (wait.kind !== "opportunity") throw new Error(`Unexpected continuation ${wait.kind}`);
      completed.player(wait.playerId).pass();
    }
    expect(completed.state.stack).toEqual([]);
    expect(completed.state.decision).toBeNull();
    expect(
      selected.every(
        (id, index) =>
          completed.state.objects[id]?.zone ===
          (declineSecond && index === 1 ? "main-deck" : "field"),
      ),
    ).toBe(true);
    expect(completed.state.zones[p.id]["main-deck"]).toEqual([...originalDeck.slice(4), ...bottom]);
  },
);
