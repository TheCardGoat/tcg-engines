import { expect, it } from "vitest";
import {
  ignisDeus,
  lorraineWanderingWarrior,
  spiritOfFire,
  woodlandSquirrels,
  idleThoughts,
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

for (const actor of ["p1", "p2"])
  for (const revealed of [false, true]) {
    it(`${actor}: Ignis native choices preserve public=${revealed} search obligations`, () => {
      const other = actor === "p1" ? "p2" : "p1";
      const base = GrandArchiveTestEngine.startFixture({
        playerOne: {
          id: actor,
          champion: spiritOfFire,
          zones: {
            hand: [ignisDeus, woodlandSquirrels, woodlandSquirrels],
            graveyard: [idleThoughts],
            "material-deck": [lorraineWanderingWarrior],
          },
        },
        playerTwo: { id: other, champion: spiritOfFire },
      });
      const id = base.player(actor).card(lorraineWanderingWarrior).objectId;
      const game = GrandArchiveTestEngine.fromState(base.program, {
        ...base.state,
        objects: revealed
          ? { ...base.state.objects, [id]: { ...base.state.objects[id]!, facing: "face-up" } }
          : base.state.objects,
      });
      const p = game.player(actor);
      p.activate(ignisDeus, {
        reservePayment: p
          .cards(woodlandSquirrels, { zone: "hand" })
          .map((c) => ({ kind: "card", cardId: c.objectId })),
      });
      for (let n = 0; !game.state.decision && n < 8; n++) {
        const wait = game.waitState();
        if (wait.kind !== "opportunity") throw new Error("Expected Opportunity");
        game.player(wait.playerId).pass();
      }
      const restore = (state: typeof game.state) =>
        restoreGrandArchiveMatchSnapshot(
          game.program,
          JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(state))),
        );
      let server = new GrandArchiveServerEngine(
        game.program,
        new GrandArchiveMatchRuntime(game.program, restore(game.state)),
      );
      const view = server.getInteractionView(actor);
      const action = view.actions.find((a) => a.inputs.some((i) => i.kind === "entity-selection"));
      if (!action) throw new Error("Expected champion choice");
      const input = action.inputs.find((i) => i.kind === "entity-selection");
      if (input?.kind !== "entity-selection") throw new Error("Expected selection");
      expect(input).toMatchObject({ min: revealed ? 1 : 0, max: 1 });
      const submission = buildInteractionSubmission({ view, action, values: { [input.id]: [id] } });
      expect(
        server.submitInteraction(actor, submission, {
          gameId: "ignis-preview",
          sourceAuthority: "server",
        }).success,
      ).toBe(true);
      server = new GrandArchiveServerEngine(
        game.program,
        new GrandArchiveMatchRuntime(game.program, restore(server.runtime.state)),
      );
      const pending = server.runtime.state;
      const d = pending.decision;
      if (d?.kind !== "announce-effect-materialization") throw new Error("Expected announcement");
      const request = {
        protocolVersion: INTERACTION_PROTOCOL_VERSION,
        stateVersion: server.getStateID(),
        actionId: `grand-archive:decision:${d.id}`,
      } as const;
      const decline = server.previewInteraction(actor, {
        ...request,
        values: { "effect-materialization": false },
      });
      expect(decline.status).toBe(revealed ? "invalid" : "ready");
      expect(server.runtime.state).toEqual(pending);
      if (decline.status === "ready") {
        const copy = new GrandArchiveServerEngine(
          game.program,
          new GrandArchiveMatchRuntime(game.program, restore(pending)),
        );
        const declined = buildInteractionSubmission({
          view: grandArchivePreviewView(actor, decline),
          action: decline.action,
          values: decline.values,
        });
        expect(
          copy.submitInteraction(actor, declined, {
            gameId: "ignis-preview",
            sourceAuthority: "server",
          }).success,
        ).toBe(true);
        expect(copy.runtime.state.objects[id]?.zone).toBe("material-deck");
        expect(copy.runtime.state.decision).toBeNull();
        expect(copy.runtime.state.zones[p.id].memory).toHaveLength(2);
      }
      const ready = server.previewInteraction(actor, {
        ...request,
        values: {
          ...(!revealed ? { "effect-materialization": true } : {}),
          "payment:floating-memory": [p.card(idleThoughts).objectId],
        },
      });
      expect(InteractionPreviewResult.safeParse(ready).success).toBe(true);
      expect(ready.status, JSON.stringify(ready)).toBe("ready");
      if (ready.status !== "ready") throw new Error("Expected ready payment");
      expect(ready.action.inputs.some((i) => i.id === "effect-materialization")).toBe(!revealed);
      const paid = buildInteractionSubmission({
        view: grandArchivePreviewView(actor, ready),
        action: ready.action,
        values: ready.values,
      });
      expect(
        server.submitInteraction(other, paid, {
          gameId: "ignis-preview",
          sourceAuthority: "server",
        }).success,
      ).toBe(false);
      expect(server.runtime.state).toEqual(pending);
      expect(
        server.submitInteraction(actor, paid, {
          gameId: "ignis-preview",
          sourceAuthority: "server",
        }).success,
      ).toBe(true);
      expect(
        server.submitInteraction(actor, paid, {
          gameId: "ignis-preview",
          sourceAuthority: "server",
        }).success,
      ).toBe(false);
      expect(server.runtime.state.objects[id]?.zone).toBe("effects-stack");
    });
  }
