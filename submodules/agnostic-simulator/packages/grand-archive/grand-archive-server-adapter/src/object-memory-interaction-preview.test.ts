import { expect, it } from "vitest";
import {
  arisannaHerbalistProdigy,
  fastCure,
  grayWolf,
  giantTortoise,
  polarisTwinklingCauldron,
  spiritOfFire,
  woodlandSquirrels,
} from "@tcg/grand-archive-cards";
import { GrandArchiveTestEngine, activeMemoryFixture } from "@tcg/grand-archive-engine/testing";
import {
  GrandArchiveMatchRuntime,
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import {
  INTERACTION_PROTOCOL_VERSION,
  InteractionPreviewResult,
  buildInteractionSubmission,
  type InteractionSubmissionValue,
} from "@tcg/protocol";
import { GrandArchiveServerEngine } from "./server-engine.ts";
import { grandArchiveCardActionId, grandArchivePreviewView } from "./interaction-preview.ts";
import { commandForGrandArchiveSubmission } from "./interaction.ts";

it.each([false, true])(
  "submits Polaris through the native preview after restore, Floating Memory=%s",
  (floating) => {
    const game = GrandArchiveTestEngine.startFixture({
      playerOne: {
        id: "p1",
        champion: spiritOfFire,
        lineage: [arisannaHerbalistProdigy],
        zones: {
          "material-deck": [polarisTwinklingCauldron],
          graveyard: [fastCure],
          memory: [woodlandSquirrels, grayWolf, giantTortoise],
        },
      },
      playerTwo: { id: "p2", champion: spiritOfFire, zones: { graveyard: [fastCure] } },
    });
    const p = game.player("p1");
    const sourceId = p.card(polarisTwinklingCauldron).objectId;
    const floatingId = p.card(fastCure).objectId;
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
      actionId: grandArchiveCardActionId({ move: "activate-card", cardId: sourceId }),
    } as const;
    const values: Record<string, InteractionSubmissionValue> = {
      "payment:floating-memory": floating ? [floatingId] : [],
      ...(floating ? {} : { "payment:memory": ["1"] }),
    };
    const preview = (draft: typeof values) => {
      const result = server.previewInteraction("p1", { ...request, values: draft });
      expect(InteractionPreviewResult.safeParse(result).success).toBe(true);
      for (const id of before.zones[p.id].memory) expect(JSON.stringify(result)).not.toContain(id);
      return result;
    };
    const initial = preview({});
    expect(initial.status).toBe("incomplete");
    if (initial.status === "unavailable") throw new Error(initial.message);
    expect(initial.action.inputs.at(-1)).toMatchObject({
      id: "payment:floating-memory",
      min: 0,
      max: 1,
    });
    if (!floating) {
      const confirm = preview({ "payment:floating-memory": [] });
      expect(confirm.status).toBe("incomplete");
      if (confirm.status === "unavailable") throw new Error(confirm.message);
      expect(confirm.action.inputs.at(-1)).toMatchObject({
        id: "payment:memory",
        kind: "option-selection",
        options: [{ id: "1" }],
      });
      expect(preview({ ...values, "payment:memory": ["2"] }).status).toBe("invalid");
      expect(preview({ ...values, "payment:memory": [before.zones[p.id].memory[0]!] }).status).toBe(
        "unavailable",
      );
    }
    expect(
      preview({ ...values, "payment:floating-memory": [game.player("p2").card(fastCure).objectId] })
        .status,
    ).toBe("invalid");
    expect(server.previewInteraction("p2", { ...request, values }).status).toBe("unavailable");
    const ready = preview(JSON.parse(JSON.stringify(values)));
    expect(ready.status).toBe("ready");
    expect(server.runtime.state).toEqual(before);
    if (ready.status !== "ready") throw new Error(JSON.stringify(ready));
    const submission = buildInteractionSubmission({
      view: grandArchivePreviewView("p1", ready),
      action: ready.action,
      values: ready.values,
      correlationId: "polaris-native",
    });
    expect(
      commandForGrandArchiveSubmission(server.runtime, "p1", submission)?.command,
    ).toMatchObject({ move: "activate-card", cardId: sourceId });
    expect(commandForGrandArchiveSubmission(server.runtime, "p2", submission)).toBeNull();
    const context = { gameId: "polaris-native", sourceAuthority: "server" as const };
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
    expect(server.runtime.state.objects[sourceId]?.zone).toBe("effects-stack");
    expect(server.runtime.state.zones[p.id].memory).toHaveLength(floating ? 3 : 2);
    expect(server.runtime.state.objects[floatingId]?.zone).toBe(
      floating ? "banishment" : "graveyard",
    );
    expect(server.submitInteraction("p1", submission, context).success).toBe(false);
    expect(preview(values).status).toBe("unavailable");
    const resolved = GrandArchiveTestEngine.fromState(game.program, server.runtime.state);
    expect(resolved.resolveStackUntilChoice()).toBe("stack-empty");
    expect(resolved.state.objects[sourceId]?.zone).toBe("field");
    expect(resolved.state.objects[sourceId]?.states.has("rested")).toBe(true);
  },
);

it.each(["field", "graveyard", "random"])(
  "previews Polaris with %s payment while Active Memory is available",
  (source) => {
    const game = GrandArchiveTestEngine.startFixture({
      playerOne: {
        id: "p1",
        champion: spiritOfFire,
        lineage: [arisannaHerbalistProdigy],
        zones: {
          "material-deck": [polarisTwinklingCauldron],
          field: [activeMemoryFixture(woodlandSquirrels)],
          graveyard: [fastCure],
          memory: [grayWolf],
        },
      },
      playerTwo: {
        id: "p2",
        champion: spiritOfFire,
        zones: { field: [activeMemoryFixture(woodlandSquirrels)] },
      },
    });
    const p = game.player("p1");
    const sourceId = p.card(polarisTwinklingCauldron).objectId;
    const active = p.card(activeMemoryFixture(woodlandSquirrels)).objectId;
    const floating = p.card(fastCure).objectId;
    const other = game.player("p2").card(activeMemoryFixture(woodlandSquirrels)).objectId;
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
    const initial = structuredClone(server.runtime.state);
    const request = {
      protocolVersion: INTERACTION_PROTOCOL_VERSION,
      stateVersion: server.getStateID(),
      actionId: grandArchiveCardActionId({ move: "activate-card", cardId: sourceId }),
    } as const;
    const preview = (values: Record<string, InteractionSubmissionValue>) => {
      const result = server.previewInteraction("p1", { ...request, values });
      expect(InteractionPreviewResult.safeParse(result).success, JSON.stringify(result)).toBe(true);
      for (const id of initial.zones[p.id].memory) expect(JSON.stringify(result)).not.toContain(id);
      return result;
    };
    const draft = preview({});
    if (draft.status === "unavailable") throw new Error(draft.message);
    expect(draft.action.inputs.at(-1)).toMatchObject({
      id: "payment:memory-sources",
      kind: "entity-selection",
      role: "cost",
      min: 0,
      max: 1,
      text: { key: expect.stringContaining("Active Memory") },
    });
    for (const bad of [[other], [active, floating], [active, active]])
      expect(preview({ "payment:memory-sources": bad }).status).toBe("invalid");
    const values = {
      "payment:memory-sources":
        source === "field" ? [active] : source === "graveyard" ? [floating] : [],
      ...(source === "random" ? { "payment:memory": ["1"] } : {}),
    };
    expect(preview({ ...values, "payment:floating-memory": [floating] }).status).not.toBe("ready");
    const ready = preview(values);
    expect(ready.status).toBe("ready");
    if (ready.status !== "ready") throw new Error(JSON.stringify(ready));
    const submission = buildInteractionSubmission({
      view: grandArchivePreviewView("p1", ready),
      action: ready.action,
      values: ready.values,
      correlationId: "polaris-sources",
    });
    expect(commandForGrandArchiveSubmission(server.runtime, "p2", submission)).toBeNull();
    expect(server.runtime.state).toEqual(initial);
    expect(
      server.submitInteraction("p1", JSON.parse(JSON.stringify(submission)), {
        gameId: "polaris-sources",
        sourceAuthority: "server",
      }).success,
    ).toBe(true);
    expect(server.runtime.state.objects[sourceId]?.zone).toBe("effects-stack");
    expect(server.runtime.state.objects[active]?.zone).toBe(
      source === "field" ? "graveyard" : "field",
    );
    expect(server.runtime.state.objects[floating]?.zone).toBe(
      source === "graveyard" ? "banishment" : "graveyard",
    );
    expect(server.runtime.state.zones[p.id].memory).toHaveLength(source === "random" ? 0 : 1);
  },
);
