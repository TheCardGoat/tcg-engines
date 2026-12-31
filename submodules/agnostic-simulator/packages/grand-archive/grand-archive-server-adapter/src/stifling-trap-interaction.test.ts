import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  GrandArchiveMatchRuntime,
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import {
  stiflingTrap,
  elucidatePlans,
  woodlandSquirrels,
  giantTortoise,
  spiritOfWind,
  zanderBlindingSteel,
} from "@tcg/grand-archive-cards";
import {
  INTERACTION_PROTOCOL_VERSION,
  InteractionPreviewResult,
  buildInteractionSubmission,
} from "@tcg/protocol";
import { GrandArchiveServerEngine } from "./server-engine.ts";
import { grandArchiveCardActionId, grandArchivePreviewView } from "./interaction-preview.ts";
import { commandForGrandArchiveSubmission } from "./interaction.ts";

it("restores and submits Stifling Trap's targeted memory activation with two counters and no reserve", () => {
  const game = GrandArchiveTestEngine.startFixture({
    playerOne: {
      id: "p1",
      champion: spiritOfWind,
      lineage: [zanderBlindingSteel],
      zones: {
        memory: [stiflingTrap],
        hand: [elucidatePlans, woodlandSquirrels, woodlandSquirrels],
        "main-deck": Array.from({ length: 4 }, () => woodlandSquirrels),
      },
    },
    playerTwo: {
      id: "p2",
      champion: spiritOfWind,
      zones: {
        field: [giantTortoise],
        "main-deck": Array.from({ length: 4 }, () => woodlandSquirrels),
      },
    },
  });
  const p = game.player("p1"),
    q = game.player("p2"),
    source = p.card(stiflingTrap),
    target = q.card(giantTortoise),
    hero = p.card(spiritOfWind);
  p.activate(elucidatePlans, {
    reservePayment: p
      .cards(woodlandSquirrels, { zone: "hand" })
      .map((c) => ({ kind: "card", cardId: c.objectId })),
  });
  expect(game.resolveStackUntilChoice()).toBe("stack-empty");
  for (
    let n = 0;
    n < 40 && !(game.state.turn.playerId === q.id && game.state.turn.phase === "main");
    n++
  ) {
    const wait = game.waitState();
    if (wait.kind === "opportunity") game.player(wait.playerId).pass();
    else if (wait.kind === "materialization-choice")
      game.player(wait.playerId).execute({ move: "skip-materialization" });
    else throw new Error(`Unexpected phase wait ${wait.kind}`);
  }
  expect(game.state.turn.playerId).toBe(q.id);
  q.pass();
  const server = new GrandArchiveServerEngine(
    game.program,
    new GrandArchiveMatchRuntime(
      game.program,
      restoreGrandArchiveMatchSnapshot(
        game.program,
        JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
      ),
    ),
  );
  const before = structuredClone(server.runtime.state);
  const request = {
    protocolVersion: INTERACTION_PROTOCOL_VERSION,
    stateVersion: server.getStateID(),
    actionId: grandArchiveCardActionId({ move: "activate-card", cardId: source.objectId }),
  } as const;
  const first = server.previewInteraction("p1", { ...request, values: {} });
  expect(InteractionPreviewResult.safeParse(first).success).toBe(true);
  expect(first.status).toBe("incomplete");
  if (first.status === "unavailable") throw new Error(first.message);
  expect(first.action.inputs).toHaveLength(1);
  const input = first.action.inputs[0];
  if (input?.kind !== "entity-selection") throw new Error("Expected ally target");
  expect(input.candidates.map((c) => c.entity.instanceId)).toContain(target.objectId);
  expect(
    server.previewInteraction("p1", {
      ...request,
      values: { [input.id]: [q.card(spiritOfWind).objectId] },
    }).status,
  ).toBe("invalid");
  const values = { [input.id]: [target.objectId] };
  expect(server.previewInteraction("p2", { ...request, values }).status).toBe("unavailable");
  const ready = server.previewInteraction("p1", { ...request, values });
  expect(ready.status, JSON.stringify(ready)).toBe("ready");
  expect(server.runtime.state).toEqual(before);
  if (ready.status !== "ready") throw new Error(JSON.stringify(ready));
  expect(ready.action.inputs.some((i) => i.id.startsWith("payment:reserve"))).toBe(false);
  const submission = buildInteractionSubmission({
    view: grandArchivePreviewView("p1", ready),
    action: ready.action,
    values: ready.values,
  });
  expect(commandForGrandArchiveSubmission(server.runtime, "p1", submission)?.command).toMatchObject(
    { move: "activate-card", cardId: source.objectId },
  );
  expect(commandForGrandArchiveSubmission(server.runtime, "p2", submission)).toBeNull();
  const context = { gameId: "stifling-memory", sourceAuthority: "server" as const };
  expect(
    server.submitInteraction(
      "p1",
      { ...submission, stateVersion: submission.stateVersion + 1 },
      context,
    ).success,
  ).toBe(false);
  expect(server.runtime.state).toEqual(before);
  expect(
    server.submitInteraction("p1", JSON.parse(JSON.stringify(submission)), context).success,
  ).toBe(true);
  expect(server.runtime.state.objects[hero.objectId]!.counters.preparation ?? 0).toBe(0);
  expect(server.runtime.state.objects[source.objectId]?.zone).toBe("effects-stack");
  expect(server.submitInteraction("p1", submission, context).success).toBe(false);
  const resolved = GrandArchiveTestEngine.fromState(game.program, server.runtime.state);
  expect(resolved.resolveStackUntilChoice()).toBe("stack-empty");
  expect(resolved.markedDamage(target.objectId)).toBe(2);
  expect(resolved.state.objects[source.objectId]?.zone).toBe("graveyard");
});
