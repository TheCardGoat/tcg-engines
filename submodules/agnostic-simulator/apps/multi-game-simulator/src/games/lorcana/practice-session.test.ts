import { DECK_FIXTURES } from "@tcg/lorcana-cards/practice-decks";
import { lorcanaPlayerInteractions } from "@tcg/lorcana-server-adapter/player-interactions";
import { LorcanaServerEngine } from "@tcg/lorcana-server-adapter";
import { buildInteractionSubmission } from "@tcg/protocol";
import { expect, test } from "vite-plus/test";
import { restoreLorcanaFork } from "./replay-fork";
import { projectLorcanaTable } from "./board-projection";
import { createPracticeSession } from "./practice-session";

test("both seats can start a game, ink and end a turn through the shared interaction protocol", () => {
  const match = createPracticeSession(
    [DECK_FIXTURES[0]!.cards, DECK_FIXTURES[1]!.cards],
    "migration-check",
  );
  const adapter = new LorcanaServerEngine(match.server);
  const context = { gameId: "practice", sourceAuthority: "server" } as const;
  try {
    expect(adapter.getInteractionView("spectator")).toBeUndefined();
    function current() {
      const client = match.clients.find(
        (client) => client.getClientPlayerId() === match.server.getCurrentActorId(),
      )!;
      return { client, ...lorcanaPlayerInteractions(client) };
    }
    function play(actionPrefix: string) {
      const { client, view, command } = current();
      const action = view.actions.find((action) => action.id.startsWith(actionPrefix))!;
      expect(action).toBeDefined();
      const submission = buildInteractionSubmission({
        view,
        action,
        values: action.id === "alterHand" ? { cards: [] } : {},
      });
      const move = command(submission)!;
      expect(move).toBeDefined();
      const actorId = client.getClientPlayerId();
      const other = match.clients.find((opponent) => opponent !== client)!;
      expect(adapter.getInteractionView(actorId)).toEqual(view);
      expect(
        adapter.submitInteraction(other.getClientPlayerId(), submission, context).success,
      ).toBe(false);
      const result = adapter.submitInteraction(actorId, submission, context);
      expect(adapter.submitInteraction(actorId, submission, context).success).toBe(false);
      expect(result.success).toBe(true);
      expect(client.getBoard().stateID).toBeGreaterThan(view.stateVersion);
      expect(lorcanaPlayerInteractions(client).command(submission)).toBeUndefined();
    }

    play("first:player_one");
    play("alterHand");
    play("alterHand");
    const { client } = current();
    const board = client.getBoard();
    const table = projectLorcanaTable(board, client.getClientPlayerId(), () => undefined);
    const otherHand = table.table.zones.find((zone) => zone.id === "hand:player_two")!;
    expect(otherHand.count).toBe(7);
    for (const id of otherHand.entityIds) {
      expect(table.entities.find((entity) => entity.id === id)?.face).toBe("hidden");
    }
    const privateFrame = adapter.getReplayForkState();
    expect(() =>
      restoreLorcanaFork({
        state: adapter.getViewerState({ role: "replay" }),
        cardsMaps: privateFrame.cardsMaps,
      }),
    ).toThrow();
    for (const seat of [0, 1]) {
      const fork = restoreLorcanaFork(structuredClone(privateFrame));
      try {
        expect(fork.server.getStateID()).toBe(match.server.getStateID());
        const human = fork.clients[seat]!;
        if (fork.server.getCurrentActorId() !== human.getClientPlayerId()) {
          const bot = fork.clients[1 - seat]!;
          expect(fork.server.dispatch("passTurn", bot.getClientPlayerId(), {}).success).toBe(true);
        }
        const { view, command } = lorcanaPlayerInteractions(human);
        const action = view.actions.find((a) => a.id.startsWith("putCardIntoInkwell:"))!;
        const move = command(buildInteractionSubmission({ view, action, values: {} }))!;
        expect(fork.server.dispatch(move.move, human.getClientPlayerId(), move.args).success).toBe(
          true,
        );
        expect(human.getBoard().players[human.getClientPlayerId()]!.inkwell).toHaveLength(1);
      } finally {
        fork.dispose();
      }
    }
    play("putCardIntoInkwell:");
    expect(client.getBoard().players.player_one!.inkwell).toHaveLength(1);
    play("passTurn");
    expect(current().view.actorId).toBe("player_two");
  } finally {
    match.dispose();
  }
});
