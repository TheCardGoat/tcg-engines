import { expect, it } from "vitest";
import {
  extricatingTouch,
  fireball,
  luxemSight,
  spiritOfWater,
  woodlandSquirrels,
} from "@tcg/grand-archive-cards";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  GrandArchiveMatchRuntime,
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { projectGrandArchiveViewerLog } from "@tcg/grand-archive-engine/log";
import { buildInteractionSubmission } from "@tcg/protocol";
import { GrandArchiveServerEngine } from "./server-engine.ts";

for (const owner of ["p1", "p2"])
  for (const zone of ["hand", "memory"] as const)
    it(`Extricating Touch exposes the revealed ${owner} ${zone} choices through authenticated resources`, () => {
      const game = GrandArchiveTestEngine.startFixture({
        playerOne: {
          id: "p1",
          champion: spiritOfWater,
          zones: {
            hand: [
              extricatingTouch,
              woodlandSquirrels,
              woodlandSquirrels,
              woodlandSquirrels,
              fireball,
              fireball,
              luxemSight,
            ],
            memory: [luxemSight, fireball, woodlandSquirrels],
          },
        },
        playerTwo: {
          id: "p2",
          champion: spiritOfWater,
          zones: {
            hand: [fireball, luxemSight, woodlandSquirrels],
            memory: [luxemSight, fireball, woodlandSquirrels],
          },
        },
      });
      const p = game.player("p1"),
        q = game.player("p2");
      p.activate(extricatingTouch, {
        modeIds: [zone],
        targets: { "target-player": [game.player(owner).id] },
        reservePayment: p
          .cards(woodlandSquirrels, { zone: "hand" })
          .map((c) => ({ kind: "card", cardId: c.objectId })),
      });
      const candidates = game.player(owner).zone(zone),
        selected = candidates.at(-1)!.objectId;
      const beforeResolve = new GrandArchiveServerEngine(
        game.program,
        new GrandArchiveMatchRuntime(game.program, game.state),
      );
      if (owner === "p2") {
        const payload = JSON.stringify({
          view: beforeResolve.getViewerState({ role: "player", actorId: "p1" }),
          resources: beforeResolve.getViewerResources({ role: "player", actorId: "p1" }),
          interaction: beforeResolve.getInteractionView("p1"),
        });
        for (const c of candidates) expect(payload).not.toContain(c.objectId);
      }
      expect(game.resolveStackUntilChoice()).toBe("decision");
      const state = game.state,
        restored = restoreGrandArchiveMatchSnapshot(
          game.program,
          JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(state))),
        );
      for (const checkpoint of [state, restored]) {
        const server = new GrandArchiveServerEngine(
          game.program,
          new GrandArchiveMatchRuntime(game.program, checkpoint),
        );
        const view = server.getInteractionView("p1"),
          action = view.actions.find((a) =>
            a.inputs.some((input) => input.kind === "entity-selection"),
          );
        if (!action) throw new Error("Expected discard form");
        const input = action.inputs.find((i) => i.kind === "entity-selection");
        if (input?.kind !== "entity-selection") throw new Error("Expected card candidates");
        expect(input).toMatchObject({ min: 1, max: 1 });
        expect(input.candidates.map((c) => c.entity.instanceId).sort()).toEqual(
          candidates.map((c) => c.objectId).sort(),
        );
        const resources = server.getViewerResources({ role: "player", actorId: "p1" });
        if (!("authorizedCardDefinitionIds" in resources))
          throw new Error("Expected authorized resources");
        for (const card of candidates) {
          expect(resources.authorizedCardDefinitionIds?.[card.objectId]).toBe(card.definitionId);
          expect(new Map(Object.entries(resources.cardsById)).has(card.definitionId)).toBe(true);
          expect(
            input.candidates.find((c) => c.entity.instanceId === card.objectId)?.entity
              .definitionId,
          ).toBe(card.definitionId);
        }
        for (const viewerId of [p.id, q.id]) {
          const reveals = projectGrandArchiveViewerLog(
            game.program,
            checkpoint,
            viewerId,
            checkpoint.eventHistory,
          ).filter((entry) => entry.key === "grand-archive.card.revealed");
          expect(reveals).toHaveLength(candidates.length);
          expect(reveals.map((entry) => entry.values.cardName).sort()).toEqual(
            candidates
              .map((card) =>
                new Map([
                  [fireball.canonicalId, "Fireball"],
                  [luxemSight.canonicalId, "Luxem Sight"],
                  [woodlandSquirrels.canonicalId, "Woodland Squirrels"],
                ]).get(card.definitionId),
              )
              .sort(),
          );
        }
        const before = server.runtime.state;
        const submit = (ids: string[], actor = "p1") =>
          server.submitInteraction(
            actor,
            buildInteractionSubmission({ view, action, values: { [input.id]: ids } }),
            { gameId: "extricating-touch", sourceAuthority: "server" },
          );
        expect(submit([selected], "p2").success).toBe(false);
        expect(server.runtime.state).toBe(before);
        for (const ids of [
          [],
          [selected, selected],
          [candidates[0]!.objectId, candidates[1]!.objectId],
          [game.player(owner).card(spiritOfWater).objectId],
        ]) {
          expect(submit(ids).success).toBe(false);
          expect(server.runtime.state).toBe(before);
        }
        expect(submit([selected]).success).toBe(true);
        expect(server.runtime.state.objects[selected]?.zone).toBe("graveyard");
        expect(server.runtime.state.decision).toBeNull();
        expect(server.runtime.state.stack).toHaveLength(0);
        const after = server.runtime.state;
        expect(submit([selected])).toMatchObject({
          success: false,
          errorCode: "stale_interaction",
        });
        expect(server.runtime.state).toBe(after);
      }
    });
