import { expect, it } from "vitest";
import {
  beseechTheWinds,
  explosiveRune,
  theMajesticSpirit,
  lorraineWanderingWarrior,
  lorraineBlademaster,
  lorraineCruxKnight,
  trainingSword,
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

it.each([
  { actor: "p1", reason: "elements", target: explosiveRune },
  { actor: "p2", reason: "elements", target: explosiveRune },
  { actor: "p1", reason: "fixed shortfall", target: theMajesticSpirit },
  { actor: "p2", reason: "fixed shortfall", target: theMajesticSpirit },
])("excludes $reason candidates for $actor after restoration", ({ actor, reason, target }) => {
  const other = actor === "p1" ? "p2" : "p1";
  const game = GrandArchiveTestEngine.startFixture({
    playerOne: {
      id: actor,
      champion: spiritOfWind,
      lineage:
        reason === "fixed shortfall"
          ? [lorraineWanderingWarrior, lorraineBlademaster, lorraineCruxKnight]
          : [],
      zones: {
        hand: [beseechTheWinds, ...Array.from({ length: 3 }, () => woodlandSquirrels)],
        "material-deck": [target, trainingSword],
      },
    },
    playerTwo: { id: other, champion: spiritOfWind },
  });
  const p = game.player(actor);
  p.activate(beseechTheWinds, {
    reservePayment: p
      .cards(woodlandSquirrels, { zone: "hand" })
      .map((c) => ({ kind: "card", cardId: c.objectId })),
  });
  for (let n = 0; !game.state.decision && n < 8; n++) {
    const wait = game.waitState();
    if (wait.kind !== "opportunity") throw new Error("Expected Opportunity");
    game.player(wait.playerId).pass();
  }
  const state = restoreGrandArchiveMatchSnapshot(
    game.program,
    JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
  );
  const server = new GrandArchiveServerEngine(
    game.program,
    new GrandArchiveMatchRuntime(game.program, state),
  );
  const legal = p.card(trainingSword).objectId,
    illegal = p.card(target).objectId;
  const view = server.getInteractionView(actor);
  const action = view.actions.find((a) => a.inputs.some((i) => i.kind === "entity-selection"));
  if (!action) throw new Error("Expected materialization search form");
  const input = action.inputs.find((i) => i.kind === "entity-selection");
  if (input?.kind !== "entity-selection") throw new Error("Expected card picker");
  expect(input).toMatchObject({ min: 1, max: 1 });
  expect(input.candidates.map((c) => c.entity.instanceId)).toEqual([legal]);
  expect(JSON.stringify(server.getInteractionView(other))).not.toContain(legal);
  const submit = (ids: string[], who = actor) =>
    server.submitInteraction(
      who,
      buildInteractionSubmission({ view, action, values: { [input.id]: ids } }),
      { gameId: "materialization-legality", sourceAuthority: "server" },
    );
  for (const ids of [[illegal], []]) {
    expect(submit(ids).success).toBe(false);
    expect(server.runtime.state).toEqual(state);
  }
  expect(submit([legal], other).success).toBe(false);
  expect(server.runtime.state).toEqual(state);
  expect(submit([legal]).success).toBe(true);
  expect(submit([legal]).success).toBe(false);
  const decision = server.runtime.state.decision;
  if (decision?.kind !== "announce-effect-materialization")
    throw new Error("Expected materialization announcement");
  expect(decision.mayDecline).toBeUndefined();
  const preview = server.previewInteraction(actor, {
    protocolVersion: INTERACTION_PROTOCOL_VERSION,
    stateVersion: server.getStateID(),
    actionId: `grand-archive:decision:${decision.id}`,
    values: {},
  });
  expect(InteractionPreviewResult.safeParse(preview).success).toBe(true);
  expect(preview.status, JSON.stringify(preview)).toBe("ready");
  if (preview.status !== "ready") throw new Error("Expected ready materialization");
  const submission = buildInteractionSubmission({
    view: grandArchivePreviewView(actor, preview),
    action: preview.action,
    values: preview.values,
  });
  expect(
    server.submitInteraction(actor, submission, {
      gameId: "materialization-legality",
      sourceAuthority: "server",
    }).success,
  ).toBe(true);
  expect(server.runtime.state.objects[legal]?.zone).toBe("effects-stack");
  expect(server.runtime.state.objects[illegal]?.zone).toBe("material-deck");
});
