import { expect, it } from "vitest";
import {
  materializePolearm,
  crescentGlaive,
  trainingSword,
  nippingKicker,
  spiritOfWind,
  woodlandSquirrels,
} from "@tcg/grand-archive-cards";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  GrandArchiveMatchRuntime,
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
  ["p1", false],
  ["p2", false],
  ["p1", true],
  ["p2", true],
] as const)(
  "offers native effect materialization for %s with high-number declaration=%s",
  (actor, highNumber) => {
    if (crescentGlaive.layout.kind !== "single-faced") throw new Error("Expected face");
    const polearm = highNumber
      ? {
          ...crescentGlaive,
          canonicalId: "effect-preview-polearm",
          slug: "effect-preview-polearm",
          layout: {
            kind: "single-faced" as const,
            face: {
              ...crescentGlaive.layout.face,
              id: "effect-preview-polearm:face:default",
              catalogId: "effect-preview-polearm",
              abilities: [
                {
                  id: "effect-preview-polearm-a1",
                  kind: "card-resolution" as const,
                  text: "Explicit native number control",
                  variables: [
                    { kind: "chosen" as const, symbol: "X" as const, minimum: 30, maximum: 40 },
                  ],
                  effect: { kind: "no-op" as const },
                },
              ],
            },
          },
        }
      : crescentGlaive;
    const setup = {
      champion: spiritOfWind,
      zones: {
        hand: [materializePolearm, ...Array.from({ length: 4 }, () => woodlandSquirrels)],
        "material-deck": [polearm, trainingSword],
        graveyard: Array.from({ length: 12 }, () => nippingKicker),
      },
    };
    const game = GrandArchiveTestEngine.startFixture({
      playerOne: { id: actor, ...setup },
      playerTwo: { id: actor === "p1" ? "p2" : "p1", champion: spiritOfWind },
    });
    const p = game.player(actor);
    p.activate(materializePolearm, {
      reservePayment: p
        .cards(woodlandSquirrels, { zone: "hand" })
        .map((ref) => ({ kind: "card", cardId: ref.objectId })),
    });
    for (let n = 0; !game.state.decision && n < 8; n++) {
      if (!game.state.opportunity) throw new Error("Expected Opportunity");
      game.player(game.state.opportunity.holderId).pass();
    }
    const choice = game.state.decision;
    if (choice?.kind !== "resolve-effect-choice") throw new Error("Expected Polearm choice");
    const sourceId = p.card(polearm).objectId;
    p.execute({
      move: "answer-decision",
      decisionId: choice.id,
      stateVersion: choice.stateVersion,
      answer: [sourceId],
    });
    const decision = game.state.decision;
    if (decision?.kind !== "announce-effect-materialization")
      throw new Error("Expected materialization");
    const state = restoreGrandArchiveMatchSnapshot(
      game.program,
      JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
    );
    const server = new GrandArchiveServerEngine(
      game.program,
      new GrandArchiveMatchRuntime(game.program, state),
    );
    const actionId = `grand-archive:decision:${decision.id}`;
    const action = server
      .getInteractionView(actor)
      .actions.find((action) => action.id === actionId);
    expect(action).toMatchObject({ requiresPreview: true });
    const request = {
      protocolVersion: INTERACTION_PROTOCOL_VERSION,
      stateVersion: state.stateVersion,
      actionId,
    } as const;
    const declinedServer = new GrandArchiveServerEngine(
      game.program,
      new GrandArchiveMatchRuntime(game.program, state),
    );
    const decline = declinedServer.previewInteraction(actor, {
      ...request,
      values: { "effect-materialization": false },
    });
    expect(decline.status, JSON.stringify(decline)).toBe("ready");
    if (decline.status !== "ready") throw new Error("Expected private search decline");
    const declineSubmission = buildInteractionSubmission({
      view: grandArchivePreviewView(actor, decline),
      action: decline.action,
      values: decline.values,
      correlationId: "private-materialization-decline",
    });
    expect(
      declinedServer.submitInteraction(actor, declineSubmission, {
        gameId: "effect-materialization",
        sourceAuthority: "server",
      }).success,
    ).toBe(true);
    expect(declinedServer.runtime.state.decision).toBeNull();
    expect(declinedServer.runtime.state.objects[sourceId]?.zone).toBe("material-deck");
    expect(declinedServer.runtime.state.zones[p.id].memory).toHaveLength(4);
    const initial = server.previewInteraction(actor, {
      ...request,
      values: { "effect-materialization": true },
    });
    if (highNumber) {
      if (initial.status === "unavailable") throw new Error(initial.message);
      expect(initial.action.inputs.find((input) => input.id === "variable:X")).toMatchObject({
        kind: "number",
        min: 30,
        max: 40,
      });
    }
    const numbers = { "effect-materialization": true, ...(highNumber ? { "variable:X": 37 } : {}) };
    const first = server.previewInteraction(actor, { ...request, values: numbers });
    expect(first.status).toBe("incomplete");
    if (first.status === "unavailable") throw new Error(first.message);
    const ids = p.cards(nippingKicker).map((ref) => ref.objectId);
    expect(first.action.inputs.at(-1)).toMatchObject({
      id: "payment:floating-memory",
      candidates: ids.map((id) =>
        expect.objectContaining({ entity: expect.objectContaining({ instanceId: id }) }),
      ),
    });
    const selected = ids.at(-1)!;
    const ready = server.previewInteraction(actor, {
      ...request,
      values: { ...numbers, "payment:floating-memory": [selected] },
    });
    expect(InteractionPreviewResult.safeParse(ready).success).toBe(true);
    if (ready.status !== "ready") throw new Error(JSON.stringify(ready));
    expect(server.runtime.state).toEqual(state);
    const submission = buildInteractionSubmission({
      view: grandArchivePreviewView(actor, ready),
      action: ready.action,
      values: ready.values,
      correlationId: "effect-materialization",
    });
    expect(
      commandForGrandArchiveSubmission(server.runtime, actor, submission)?.command,
    ).toMatchObject({
      move: "answer-decision",
      decisionId: decision.id,
      answer: { floatingMemoryCardIds: [selected] },
    });
    expect(
      commandForGrandArchiveSubmission(server.runtime, actor === "p1" ? "p2" : "p1", submission),
    ).toBeNull();
    expect(
      server.submitInteraction(actor, submission, {
        gameId: "effect-materialization",
        sourceAuthority: "server",
      }).success,
    ).toBe(true);
    expect(server.runtime.state.objects[sourceId]?.zone).toBe("effects-stack");
    expect(server.runtime.state.objects[selected]?.zone).toBe("banishment");
    expect(server.runtime.state.zones[p.id].memory).toHaveLength(4);
    expect(
      server.submitInteraction(actor, submission, {
        gameId: "effect-materialization",
        sourceAuthority: "server",
      }).success,
    ).toBe(false);
  },
);
