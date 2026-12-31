import { GRAND_ARCHIVE_ATTACK_ACTION_ID } from "./attack-interaction-preview.ts";
import { expect, it } from "vitest";
import {
  hailfinch,
  spiritOfFire,
  tweedledumRattledDancer,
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
  buildInteractionSubmission,
  InteractionPreviewResult,
} from "@tcg/protocol";
import { GrandArchiveServerEngine } from "./server-engine.ts";
import { grandArchivePreviewView } from "./interaction-preview.ts";
import { GRAND_ARCHIVE_DELEGATED_PAYMENT_ACTION_ID } from "./delegated-attack-payment-preview.ts";

it.each(["p1", "p2"] as const)(
  "offers restored delegated attack payment to %s without bot enumeration",
  (actor) => {
    const attacking = {
      champion: spiritOfFire,
      zones: {
        field: [tweedledumRattledDancer],
        hand: Array.from({ length: 30 }, () => woodlandSquirrels),
      },
    };
    const defending = { champion: spiritOfFire, zones: { field: [hailfinch] } };
    const game = GrandArchiveTestEngine.startFixture({
      playerOne: { id: "p1", ...(actor === "p1" ? attacking : defending) },
      playerTwo: { id: "p2", ...(actor === "p2" ? attacking : defending) },
      firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
    });
    const p = game.player(actor),
      q = game.player(actor === "p1" ? "p2" : "p1");
    const runtime = new GrandArchiveMatchRuntime(game.program, game.state);
    const declarationServer = new GrandArchiveServerEngine(game.program, runtime);
    expect(
      declarationServer
        .getInteractionView(actor)
        .actions.some((action) => action.id === GRAND_ARCHIVE_ATTACK_ACTION_ID),
    ).toBe(true);
    const declarationRequest = {
      protocolVersion: INTERACTION_PROTOCOL_VERSION,
      stateVersion: runtime.state.stateVersion,
      actionId: GRAND_ARCHIVE_ATTACK_ACTION_ID,
      values: {
        attacker: [p.card(tweedledumRattledDancer).objectId],
        weapons: [],
        "attack-kind": ["delegated"],
        "attack-targets": [],
        "delegated-player": [q.id],
      },
    } as const;
    const beforeDeclaration = structuredClone(runtime.state);
    const declaration = declarationServer.previewInteraction(actor, declarationRequest);
    expect(declaration.status, JSON.stringify(declaration)).toBe("ready");
    expect(InteractionPreviewResult.safeParse(declaration).success).toBe(true);
    expect(runtime.state).toEqual(beforeDeclaration);
    expect(
      declarationServer.previewInteraction(actor, {
        ...declarationRequest,
        values: { ...declarationRequest.values, "delegated-player": [p.id] },
      }).status,
    ).toBe("invalid");
    expect(
      declarationServer.previewInteraction(actor, {
        ...declarationRequest,
        values: { ...declarationRequest.values, "attack-targets": [q.card(hailfinch).objectId] },
      }).status,
    ).toBe("invalid");
    expect(
      declarationServer.previewInteraction(actor, {
        ...declarationRequest,
        values: {
          ...declarationRequest.values,
          "payment:reserve:0": p
            .zone("hand")
            .slice(-2)
            .map((card) => `card:${card.objectId}`),
        },
      }).status,
    ).toBe("invalid");
    if (declaration.status !== "ready") throw new Error("Expected delegated declaration");
    const declaredSubmission = buildInteractionSubmission({
      view: grandArchivePreviewView(actor, declaration),
      action: declaration.action,
      values: declaration.values,
    });
    expect(
      declarationServer.submitInteraction(actor, declaredSubmission, {
        gameId: "native-delegation",
        sourceAuthority: "server",
      }).success,
    ).toBe(true);
    const defenderView = declarationServer.getInteractionView(q.id);
    const defenderAction = defenderView.actions.find((action) =>
      action.inputs.some((input) => input.id === "defender"),
    );
    if (!defenderAction) throw new Error("Missing defender action");
    const defenderSubmission = buildInteractionSubmission({
      view: defenderView,
      action: defenderAction,
      values: { defender: [q.card(hailfinch).objectId] },
    });
    expect(
      declarationServer.submitInteraction(q.id, defenderSubmission, {
        gameId: "native-delegation",
        sourceAuthority: "server",
      }).success,
    ).toBe(true);
    const server = new GrandArchiveServerEngine(
      game.program,
      new GrandArchiveMatchRuntime(
        game.program,
        restoreGrandArchiveMatchSnapshot(
          game.program,
          JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(runtime.state))),
        ),
      ),
    );
    const before = structuredClone(server.runtime.state);
    expect(
      server
        .getInteractionView(actor)
        .actions.some((action) => action.id === GRAND_ARCHIVE_DELEGATED_PAYMENT_ACTION_ID),
    ).toBe(true);
    expect(
      server
        .getInteractionView(q.id)
        .actions.some((action) => action.id === GRAND_ARCHIVE_DELEGATED_PAYMENT_ACTION_ID),
    ).toBe(false);
    const request = {
      protocolVersion: INTERACTION_PROTOCOL_VERSION,
      stateVersion: server.getStateID(),
      actionId: GRAND_ARCHIVE_DELEGATED_PAYMENT_ACTION_ID,
      values: {},
    } as const;
    const incomplete = server.previewInteraction(actor, request);
    expect(incomplete.status).toBe("incomplete");
    const decisionActions = server
      .getInteractionView(actor)
      .actions.filter((action) => action.id.startsWith("grand-archive:decision:"));
    expect(decisionActions).toHaveLength(1);
    expect(decisionActions[0]?.inputs[0]).toMatchObject({
      id: "attack-payment-choice",
      options: [{ id: "pay" }, { id: "decline" }],
    });

    expect(InteractionPreviewResult.safeParse(incomplete).success).toBe(true);
    const selected = p
      .zone("hand")
      .slice(-2)
      .map((card) => card.objectId);
    const ready = server.previewInteraction(actor, {
      ...request,
      values: {
        "attack-payment-choice": ["pay"],
        "payment:reserve:0": selected.map((id) => `card:${id}`),
      },
    });
    expect(ready.status, JSON.stringify(ready)).toBe("ready");
    expect(InteractionPreviewResult.safeParse(ready).success).toBe(true);
    expect(server.runtime.state).toEqual(before);
    if (ready.status !== "ready") throw new Error("Expected payment");
    const submission = buildInteractionSubmission({
      view: grandArchivePreviewView(actor, ready),
      action: ready.action,
      values: ready.values,
    });
    const context = { gameId: "delegated-payment", sourceAuthority: "server" as const };
    expect(server.submitInteraction(q.id, submission, context).success).toBe(false);
    expect(
      server.submitInteraction(
        actor,
        { ...submission, stateVersion: submission.stateVersion + 1 },
        context,
      ).success,
    ).toBe(false);
    expect(server.submitInteraction(actor, submission, context).success).toBe(true);
    expect(server.runtime.state.zones[p.id].memory).toEqual(selected);
    expect(server.runtime.state.combat?.targetIds).toEqual([q.card(hailfinch).objectId]);
    expect(server.submitInteraction(actor, submission, context).success).toBe(false);
  },
);
