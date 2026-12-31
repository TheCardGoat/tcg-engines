import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  GrandArchiveMatchRuntime,
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import {
  varuckanSoulknife,
  mercenarysBlade,
  fireball,
  elucidatePlans,
  woodlandSquirrels,
  spiritOfFire,
  zanderBlindingSteel,
} from "@tcg/grand-archive-cards";
import {
  INTERACTION_PROTOCOL_VERSION,
  InteractionPreviewResult,
  buildInteractionSubmission,
  type InteractionSubmissionValue,
} from "@tcg/protocol";
import { GrandArchiveServerEngine } from "./server-engine.ts";
import { grandArchiveCardActionId, grandArchivePreviewView } from "./interaction-preview.ts";
import { commandForGrandArchiveSubmission } from "./interaction.ts";

it.each([varuckanSoulknife, mercenarysBlade])(
  "submits $slug's material-deck permission through restored native forms",
  (card) => {
    if (zanderBlindingSteel.layout.kind !== "single-faced")
      throw new Error("Expected champion face");
    // Contract fixture: Varuckan requires an actual Fire champion identity, not merely Fire access.
    const champion =
      card === varuckanSoulknife
        ? {
            ...zanderBlindingSteel,
            layout: {
              kind: "single-faced" as const,
              face: {
                ...zanderBlindingSteel.layout.face,
                elements: ["FIRE" as const],
                abilities: [],
              },
            },
          }
        : zanderBlindingSteel;
    const game = GrandArchiveTestEngine.startFixture({
      playerOne: {
        id: "p1",
        champion: spiritOfFire,
        lineage: [champion],
        zones: {
          "material-deck": [card],
          graveyard: Array.from({ length: 15 }, () => fireball),
          hand: [elucidatePlans, woodlandSquirrels, woodlandSquirrels],
        },
      },
      playerTwo: { id: "p2", champion: spiritOfFire, zones: { graveyard: [fireball] } },
    });
    const p = game.player("p1"),
      source = p.card(card).objectId;
    if (card === mercenarysBlade) {
      p.activate(elucidatePlans, {
        reservePayment: p
          .cards(woodlandSquirrels, { zone: "hand" })
          .map((c) => ({ kind: "card", cardId: c.objectId })),
      });
      expect(game.resolveStackUntilChoice()).toBe("stack-empty");
    }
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
      actionId: grandArchiveCardActionId({ move: "activate-card", cardId: source }),
    } as const;
    const initial = server.previewInteraction("p1", { ...request, values: {} });
    expect(InteractionPreviewResult.safeParse(initial).success).toBe(true);
    expect(initial.status).toBe(card === varuckanSoulknife ? "incomplete" : "ready");
    if (initial.status === "unavailable") throw new Error(initial.message);
    const view = server.getInteractionView("p1");
    expect(view.actions.some((a) => a.source?.instanceId === source)).toBe(true);
    const values: Record<string, InteractionSubmissionValue> = {};
    const donors = p.cards(fireball, { zone: "graveyard" }).map((c) => c.objectId);
    if (card === varuckanSoulknife) {
      const input = initial.action.inputs.at(-1);
      if (input?.kind !== "entity-selection") throw new Error("Expected graveyard payment choice");
      expect(input.candidates.map((c) => c.entity.instanceId)).toEqual(donors);
      expect(input).toMatchObject({ min: 3, max: 3 });
      values[input.id] = donors.slice(-3);
      for (const invalid of [
        donors.slice(-2),
        [donors[0]!, donors[0]!, donors[1]!],
        [...donors.slice(0, 2), game.player("p2").card(fireball).objectId],
      ]) {
        expect(
          server.previewInteraction("p1", { ...request, values: { [input.id]: invalid } }).status,
        ).toBe("invalid");
      }
    }
    expect(server.previewInteraction("p2", { ...request, values }).status).toBe("unavailable");
    const ready = server.previewInteraction("p1", { ...request, values });
    expect(ready.status, JSON.stringify(ready)).toBe("ready");
    expect(server.runtime.state).toEqual(before);
    if (ready.status !== "ready") throw new Error(JSON.stringify(ready));
    const submission = buildInteractionSubmission({
      view: grandArchivePreviewView("p1", ready),
      action: ready.action,
      values: ready.values,
    });
    expect(
      commandForGrandArchiveSubmission(server.runtime, "p1", submission)?.command,
    ).toMatchObject({ move: "activate-card", cardId: source });
    expect(commandForGrandArchiveSubmission(server.runtime, "p2", submission)).toBeNull();
    const context = { gameId: "material-permissions", sourceAuthority: "server" as const };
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
    expect(server.runtime.state.objects[source]?.zone).toBe("effects-stack");
    if (card === varuckanSoulknife) {
      for (const id of donors.slice(-3))
        expect(server.runtime.state.objects[id]?.zone).toBe("banishment");
      expect(server.runtime.state.zones[p.id].graveyard).toHaveLength(12);
    } else
      expect(
        server.runtime.state.objects[p.card(spiritOfFire).objectId]!.counters.preparation,
      ).toBe(1);
    expect(server.submitInteraction("p1", submission, context).success).toBe(false);
    const resolved = GrandArchiveTestEngine.fromState(game.program, server.runtime.state);
    expect(resolved.resolveStackUntilChoice()).toBe("stack-empty");
    expect(resolved.state.objects[source]?.zone).toBe("field");
  },
);
