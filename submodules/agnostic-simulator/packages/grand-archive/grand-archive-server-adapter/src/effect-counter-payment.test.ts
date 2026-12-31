import { expect, it } from "vitest";
import {
  diaoChanEnchantress,
  freezingGambit,
  spiritOfWater,
  pawnPiece,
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

it.each([
  { actor: "p1", decline: false },
  { actor: "p2", decline: false },
  { actor: "p1", decline: true },
  { actor: "p2", decline: true },
])("previews Diao Chan's counter payment for $actor (decline: $decline)", ({ actor, decline }) => {
  const other = actor === "p1" ? "p2" : "p1";
  const base = GrandArchiveTestEngine.startFixture({
    firstPlayer: "playerTwo",
    playerOne: {
      id: actor,
      champion: spiritOfWater,
      lineage: [diaoChanEnchantress],
      zones: { memory: [freezingGambit], field: [pawnPiece] },
    },
    playerTwo: { id: other, champion: spiritOfWater },
  });
  const hero = base.player(actor).card(spiritOfWater).objectId;
  const game = GrandArchiveTestEngine.fromState(base.program, {
    ...base.state,
    objects: {
      ...base.state.objects,
      [hero]: { ...base.state.objects[hero]!, counters: { "named:glimmer": decline ? 1 : 4 } },
    },
  });
  game.player(other).pass();
  game.player(actor).activateAbility(diaoChanEnchantress, "00xbh8oc00-a2");
  for (let i = 0; !game.state.decision && i < 8; i++) {
    const wait = game.waitState();
    if (wait.kind !== "opportunity") throw new Error("Expected Opportunity");
    game.player(wait.playerId).pass();
  }
  const choice = game.state.decision;
  if (choice?.kind !== "resolve-effect-choice") throw new Error("Expected memory selection");
  game.player(actor).execute({
    move: "answer-decision",
    decisionId: choice.id,
    stateVersion: choice.stateVersion,
    answer: [game.player(actor).card(freezingGambit).objectId],
  });
  const decision = game.state.decision;
  if (decision?.kind !== "announce-effect-activation") throw new Error("Expected activation");
  const state = restoreGrandArchiveMatchSnapshot(
    game.program,
    JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
  );
  const server = new GrandArchiveServerEngine(
    game.program,
    new GrandArchiveMatchRuntime(game.program, state),
  );
  const request = {
    protocolVersion: INTERACTION_PROTOCOL_VERSION,
    stateVersion: server.getStateID(),
    actionId: `grand-archive:decision:${decision.id}`,
  } as const;
  if (decline) {
    const before = structuredClone(server.runtime.state);
    const preview = server.previewInteraction(actor, {
      ...request,
      values: { "effect-activation": false },
    });
    expect(InteractionPreviewResult.safeParse(preview).success).toBe(true);
    expect(preview.status, JSON.stringify(preview)).toBe("ready");
    if (preview.status !== "ready") throw new Error("Expected decline");
    expect(server.runtime.state).toEqual(before);
    const submission = buildInteractionSubmission({
      view: grandArchivePreviewView(actor, preview),
      action: preview.action,
      values: preview.values,
      correlationId: "diao-decline",
    });
    expect(
      server.submitInteraction(other, submission, { gameId: "diao", sourceAuthority: "server" })
        .success,
    ).toBe(false);
    expect(server.runtime.state).toEqual(before);
    expect(
      server.submitInteraction(actor, submission, { gameId: "diao", sourceAuthority: "server" })
        .success,
    ).toBe(true);
    expect(server.runtime.state.decision).toBeNull();
    expect(server.runtime.state.stack).toHaveLength(0);
    expect(server.runtime.state.objects[hero]!.counters["named:glimmer"]).toBe(1);
    expect(server.runtime.state.objects[decision.cardId]!.zone).toBe("memory");
    expect(
      server.submitInteraction(actor, submission, { gameId: "diao", sourceAuthority: "server" })
        .success,
    ).toBe(false);
    return;
  }
  const declarations = { "effect-activation": true, modes: ["mode-2"], "target:target-1": [hero] };
  const order = server.previewInteraction(actor, { ...request, values: declarations });
  expect(InteractionPreviewResult.safeParse(order).success).toBe(true);
  if (order.status === "unavailable") throw new Error(order.message);
  expect(JSON.stringify(order.action.inputs)).toContain("glimmer");
  const values = {
    ...declarations,
    "payment:order:": ["0", "1"],
    "payment:selection:0": [game.player(actor).card(pawnPiece).objectId],
  };
  const before = structuredClone(server.runtime.state);
  const ready = server.previewInteraction(actor, { ...request, values });
  expect(ready.status, JSON.stringify(ready)).toBe("ready");
  if (ready.status !== "ready") throw new Error("Expected ready");
  expect(server.runtime.state).toEqual(before);
  expect(server.previewInteraction(other, { ...request, values }).status).toBe("unavailable");
  expect(ready.action.inputs.some((input) => input.id.startsWith("payment:reserve:"))).toBe(false);
  const submission = buildInteractionSubmission({
    view: grandArchivePreviewView(actor, ready),
    action: ready.action,
    values: ready.values,
    correlationId: "diao-counters",
  });
  expect(
    server.submitInteraction(actor, submission, { gameId: "diao", sourceAuthority: "server" })
      .success,
  ).toBe(true);
  expect(server.runtime.state.objects[hero]!.counters["named:glimmer"]).toBe(2);
  expect(server.runtime.state.objects[decision.cardId]!.zone).toBe("effects-stack");
  expect(
    server.submitInteraction(actor, submission, { gameId: "diao", sourceAuthority: "server" })
      .success,
  ).toBe(false);
});
