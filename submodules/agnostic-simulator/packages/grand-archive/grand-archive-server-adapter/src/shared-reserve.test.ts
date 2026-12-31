import { expect, it } from "vitest";
import { spiritOfFire, woodlandSquirrels } from "@tcg/grand-archive-cards";
import { GrandArchiveTestEngine, sharedReserveFixture } from "@tcg/grand-archive-engine/testing";
import {
  projectGrandArchiveViewerLog,
  GrandArchiveMatchRuntime,
  serializeGrandArchiveMatchSnapshot,
  restoreGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { buildInteractionSubmission } from "@tcg/protocol";
import { GrandArchiveServerEngine } from "./server-engine.ts";

it.each([0, 1, 2])(
  "accepts a private opponent contribution of %i before collecting the exact balance",
  (n) => {
    const card = sharedReserveFixture(woodlandSquirrels);
    const hand = [woodlandSquirrels, woodlandSquirrels];
    const game = GrandArchiveTestEngine.startFixture({
      playerOne: { id: "p1", champion: spiritOfFire, zones: { hand: [card, ...hand] } },
      playerTwo: { id: "p2", champion: spiritOfFire, zones: { hand } },
    });
    const p = game.player("p1");
    const q = game.player("p2");
    const cardId = p.card(card).objectId;
    const ids = (player: typeof p) =>
      player.cards(woodlandSquirrels, { zone: "hand" }).map((c) => c.objectId);
    const ours = ids(p),
      theirs = ids(q);
    p.execute({ move: "activate-card", cardId });
    expect(game.state.decision).toMatchObject({
      kind: "share-reserve",
      remaining: 2,
      playerId: q.id,
    });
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
    const context = { gameId: "shared", sourceAuthority: "server" } as const;
    function pay(player: string, other: string, choices: string[], count: number, min: number) {
      const before = structuredClone(server.runtime.state);
      const view = server.getInteractionView(player);
      const inactive = JSON.stringify([
        server.getInteractionView(other),
        server.getViewerState({ role: "player", actorId: other }),
        server.getViewerResources({ role: "player", actorId: other }),
        server.getViewerState({ role: "spectator" }),
        server.getViewerState({ role: "replay" }),
        server.getViewerResources({ role: "replay" }),
        projectGrandArchiveViewerLog(game.program, server.runtime.state, game.player(other).id),
      ]);
      expect(inactive).not.toContain("continuation");
      const personal = JSON.stringify(server.getViewerState({ role: "player", actorId: player }));
      expect(personal).not.toContain("continuation");
      const log = projectGrandArchiveViewerLog(
        game.program,
        server.runtime.state,
        game.player(player).id,
      );
      expect(JSON.stringify(log)).toContain(
        `reserve payment for Reserve test (${min || 2} remaining)`,
      );
      for (const id of choices) expect(inactive).not.toContain(id);
      expect(JSON.stringify(view)).not.toContain("continuation");
      const action = view.actions.find((a) => a.inputs.some((i) => i.id === "shared-reserve"));
      if (!action) throw new Error("Missing shared reserve payment");
      expect(action.inputs).toMatchObject([
        {
          role: "cost",
          kind: "entity-selection",
          min,
          max: min || 2,
          candidates: choices.map((instanceId) => ({ entity: { instanceId } })),
          text: { key: expect.stringContaining("Reserve test") },
        },
      ]);
      const values = { "shared-reserve": choices.slice(0, count) };
      const submission = buildInteractionSubmission({
        view,
        action,
        values,
        correlationId: player,
      });
      expect(server.submitInteraction(other, submission, context).success).toBe(false);
      for (const wrong of [[cardId], [choices[0]!, choices[0]!], ...(min ? [[]] : [])])
        expect(
          server.submitInteraction(
            player,
            { ...submission, values: { "shared-reserve": wrong } },
            context,
          ).success,
        ).toBe(false);
      expect(server.runtime.state).toEqual(before);
      expect(
        server.submitInteraction(player, JSON.parse(JSON.stringify(submission)), context).success,
      ).toBe(true);
      expect(server.submitInteraction(player, submission, context).success).toBe(false);
    }
    pay(q.id, p.id, theirs, n, 0);
    if (n < 2) {
      expect(server.runtime.state.zones[q.id].memory).toHaveLength(0);
      pay(p.id, q.id, ours, 2 - n, 2 - n);
    }
    expect(server.runtime.state.objects[cardId]?.zone).toBe("effects-stack");
    expect(server.runtime.state.zones[p.id].memory).toEqual(ours.slice(0, 2 - n));
    expect(server.runtime.state.zones[q.id].memory).toEqual(theirs.slice(0, n));
  },
);
