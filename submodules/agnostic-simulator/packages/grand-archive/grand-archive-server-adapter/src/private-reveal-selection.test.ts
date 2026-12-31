import { expect, it, vi } from "vitest";
import {
  babyGraySlime,
  inquisitiveMagician,
  spiritOfWind,
  woodlandSquirrels,
} from "@tcg/grand-archive-cards";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  GrandArchiveMatchRuntime,
  listGrandArchiveLegalCommands,
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { buildInteractionSubmission } from "@tcg/protocol";
import { GrandArchiveServerEngine } from "./server-engine.ts";

it.each([
  { card: babyGraySlime, cost: 2, reward: "draw" },
  { card: inquisitiveMagician, cost: 3, reward: "enlighten" },
])(
  "exposes all private reveal choices for $card.slug without exposing them to the opponent",
  ({ card, cost, reward }) => {
    const game = GrandArchiveTestEngine.startFixture({
      playerOne: {
        id: "p1",
        champion: spiritOfWind,
        zones: {
          hand: [
            ...Array.from({ length: 17 }, () => card),
            ...Array.from({ length: cost }, () => woodlandSquirrels),
          ],
          memory: Array.from({ length: 16 }, () => card),
          "main-deck": [woodlandSquirrels],
        },
      },
      playerTwo: { id: "p2", champion: spiritOfWind, zones: { hand: [card], memory: [card] } },
    });
    const p = game.player("p1"),
      q = game.player("p2");
    p.activate(p.cards(card, { zone: "hand" })[0]!, {
      reservePayment: p
        .cards(woodlandSquirrels, { zone: "hand" })
        .map((ref) => ({ kind: "card", cardId: ref.objectId })),
    });
    expect(game.resolveStackUntilChoice()).toBe("decision");
    const optional = game.state.decision;
    if (optional?.kind !== "resolve-optional-effect") throw new Error("Expected optional reveal");
    p.execute({
      move: "answer-decision",
      decisionId: optional.id,
      stateVersion: optional.stateVersion,
      answer: true,
    });
    const decision = game.state.decision;
    if (decision?.kind !== "resolve-effect-choice")
      throw new Error("Expected private reveal choice");
    const hand = p.cards(card, { zone: "hand" }).map((ref) => ref.objectId);
    const memory = p.cards(card, { zone: "memory" }).map((ref) => ref.objectId);
    const selected = [hand.at(-1)!, memory.at(-1)!];
    expect(
      listGrandArchiveLegalCommands(game.program, game.state, p.id).some(
        ({ command }) =>
          command.move === "answer-decision" &&
          Array.isArray(command.answer) &&
          JSON.stringify([...command.answer].sort()) === JSON.stringify([...selected].sort()),
      ),
    ).toBe(false);
    const restored = restoreGrandArchiveMatchSnapshot(
      game.program,
      JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
    );
    for (const state of [game.state, restored]) {
      const server = new GrandArchiveServerEngine(
        game.program,
        new GrandArchiveMatchRuntime(game.program, state),
      );
      const before = server.runtime.state;
      const view = server.getInteractionView("p1");
      const action = view.actions.find((entry) =>
        entry.inputs.some((input) => input.kind === "entity-selection"),
      );
      if (!action) throw new Error("Expected reveal form");
      const input = action.inputs[0];
      if (input?.kind !== "entity-selection") throw new Error("Expected private candidates");
      expect(input).toMatchObject({ min: 2, max: 2 });
      expect(input.candidates.map((candidate) => candidate.entity.instanceId).sort()).toEqual(
        [...hand, ...memory].sort(),
      );
      const opponentPayload = JSON.stringify({
        view: server.getViewerState({ role: "player", actorId: "p2" }),
        interaction: server.getInteractionView("p2"),
        resources: server.getViewerResources({ role: "player", actorId: "p2" }),
      });
      for (const id of selected) expect(opponentPayload).not.toContain(id);
      const submit = (ids: string[], actor = "p1") =>
        server.submitInteraction(
          actor,
          buildInteractionSubmission({ view, action, values: { [input.id]: ids } }),
          { gameId: "private-reveal", sourceAuthority: "server" },
        );
      for (const ids of [
        [selected[0]!, q.card(card, { zone: "memory" }).objectId],
        [selected[0]!, selected[0]!],
        selected.slice(0, 1),
      ]) {
        expect(submit(ids).success).toBe(false);
        expect(server.runtime.state).toBe(before);
      }
      expect(submit(selected, "p2").success).toBe(false);
      expect(server.runtime.state).toBe(before);
      expect(submit(selected).success).toBe(true);
      expect(server.runtime.state.decision).toBeNull();
      expect(server.runtime.state.stack).toHaveLength(0);
      expect(server.runtime.state.zones[p.id].hand).toHaveLength(16 + (reward === "draw" ? 1 : 0));
      expect(server.runtime.state.zones[p.id].memory).toHaveLength(16 + cost);
      const champion = p.card(spiritOfWind, { zone: "field" }).objectId;
      expect(server.runtime.state.objects[champion]!.counters.enlighten ?? 0).toBe(
        reward === "enlighten" ? 1 : 0,
      );
      expect(
        server.runtime.state.eventHistory
          .slice(state.eventHistory.length)
          .filter((event) => event.type === "card-revealed")
          .map((event) => event.objectId)
          .sort(),
      ).toEqual([...selected].sort());
      const completed = server.runtime.state;
      const viewSpy = vi.spyOn(server, "getInteractionView");
      expect(submit(selected)).toMatchObject({
        success: false,
        errorCode: "stale_interaction",
        stateID: server.getStateID(),
      });
      expect(server.runtime.state).toBe(completed);
      expect(viewSpy).not.toHaveBeenCalled();
      viewSpy.mockRestore();
    }
  },
);
