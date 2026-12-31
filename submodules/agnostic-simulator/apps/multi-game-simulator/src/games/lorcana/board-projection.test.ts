import {
  challengeKeywordsFixture,
  openingHandFixture,
  shiftFixture,
} from "@tcg/lorcana-cards/simulator-fixtures";
import { getAllCardsByIdSync } from "@tcg/lorcana-cards/cards/sync";
import { LorcanaMultiplayerTestEngine } from "@tcg/lorcana-engine/testing";
import { lorcanaPlayerInteractions } from "@tcg/lorcana-server-adapter/player-interactions";
import { buildInteractionSubmission } from "@tcg/protocol";
import { expect, test } from "vite-plus/test";
import { lorcanaPublicLog, mergeHostedLogs } from "./public-log";
import { projectLorcanaTable } from "./board-projection";

test("the shared board retains card text without requesting unlisted faces", () => {
  const { playerOne, playerTwo } = openingHandFixture;
  const engine = LorcanaMultiplayerTestEngine.createWithFixture(playerOne, playerTwo);
  try {
    const client = engine.getEngineForView("playerOne");
    const board = client.getBoard();
    const viewer = client.getClientPlayerId()!;
    const cards = getAllCardsByIdSync();
    const images = (id: string, language: string) =>
      projectLorcanaTable(board, viewer, () => cards[id], language).entities.flatMap((entity) =>
        entity.imageUrl ? [entity.imageUrl] : [],
      );
    const english = images("XG2", "en-US");
    expect(english.length).toBeGreaterThan(0);
    expect(english.every((url) => url.endsWith("/EN/003/04d.webp"))).toBe(true);
    expect(images("XG2", "de")).toEqual([]);
    expect(images("VOK", "en")).toEqual([]);
    const projected = projectLorcanaTable(board, viewer, () => cards["VOK"], "en");
    expect(
      projected.entities.some((entity) => entity.details?.rules?.some((rule) => rule.text)),
    ).toBe(true);
  } finally {
    engine.dispose();
  }
});

test("the shared board reveals each player's hand only to its owner", async () => {
  const { playerOne, playerTwo } = openingHandFixture;
  const engine = LorcanaMultiplayerTestEngine.createWithFixture(playerOne, playerTwo, {
    includeSpectator: true,
  });
  try {
    for (const role of ["playerOne", "playerTwo", "spectator"] as const) {
      const client = engine.getEngineForView(role);
      const board = client.getBoard();
      const viewer = role === "spectator" ? null : client.getClientPlayerId()!;
      const lookedUp = new Set<string>();
      const table = projectLorcanaTable(board, viewer, (id) => {
        lookedUp.add(id);
        return undefined;
      });
      for (const seat of board.playerOrder) {
        const zone = table.table.zones.find((zone) => zone.id === "hand:" + seat)!;
        expect(zone.count).toBe(7);
        const visible = table.entities.filter(
          (entity) => zone.entityIds.includes(entity.id) && entity.face === "public",
        );
        expect(visible).toHaveLength(seat === viewer ? 7 : 0);
      }
      if (!viewer) expect(lookedUp.size).toBe(0);
    }
  } finally {
    await engine.dispose();
  }
});

test("a shared challenge produces the same discard zones as the dedicated harness", async () => {
  const { playerOne, playerTwo } = challengeKeywordsFixture;
  const create = () => LorcanaMultiplayerTestEngine.createWithFixture(playerOne, playerTwo);
  const target = create();
  const baseline = create();
  try {
    const player = target.asLorcanaPlayerOne();
    const registry = lorcanaPlayerInteractions(player);
    const attack = registry.view.actions.find(
      (action) => action.intent === "attack" && action.text.key.includes("Captain Hook"),
    )!;
    const input = attack.inputs[0];
    if (!input || input.kind !== "entity-selection") throw new Error("Missing challenge targets");
    const defender = input.candidates.find((candidate) => candidate.text?.key.includes("Simba"))!
      .entity.instanceId;
    const cmd = registry.command(
      buildInteractionSubmission({
        view: registry.view,
        action: attack,
        values: { cards: [defender] },
      }),
    )!;
    expect(
      target.getServerEngine().dispatch(cmd.move, player.getClientPlayerId(), cmd.args).success,
    ).toBe(true);
    const spectator = target.getEngineForView("spectator").getBoard();
    const publicBoard = projectLorcanaTable(spectator, null, () => undefined);
    const history = target.getServerEngine().getMoveLogHistory();
    const challenge = history.find((log) => log.moveType === "challenge")!;
    expect(challenge).toBeDefined();
    const entries = lorcanaPublicLog(history, publicBoard);
    expect(entries.find((entry) => entry.sourceKey === "lorcana.move.challenge")?.message).toMatch(
      /Challenged Simba.*with Captain Hook/,
    );
    const withPrivateCopy = {
      ...challenge,
      privateByPlayerId: { [challenge.playerId]: challenge.public },
    };
    expect(lorcanaPublicLog([withPrivateCopy], publicBoard)).toEqual(
      lorcanaPublicLog([challenge], publicBoard),
    );
    const hook = challengeKeywordsFixture.playerOne.play[1]!;
    const simba = challengeKeywordsFixture.playerTwo.play[1]!.card;
    expect(baseline.asPlayerOne().challenge(hook, simba).success).toBe(true);
    for (const seat of ["player_one", "player_two"]) {
      function discarded(engine: LorcanaMultiplayerTestEngine) {
        const board = engine.getEngineForView("spectator").getBoard();
        return board.players[seat]!.discard.map((id) => board.cards[id]!.fullName);
      }
      expect(discarded(target)).toEqual(discarded(baseline));
      expect(discarded(target)).toHaveLength(1);
    }
  } finally {
    await Promise.all([target.dispose(), baseline.dispose()]);
  }
});

test("Shift history retains both public names when the covered card becomes hidden", async () => {
  const engine = LorcanaMultiplayerTestEngine.createWithFixture(
    shiftFixture.playerOne,
    shiftFixture.playerTwo,
    { includeSpectator: true },
  );
  try {
    const player = engine.asLorcanaPlayerOne();
    const registry = lorcanaPlayerInteractions(player);
    const action = registry.view.actions.find(
      (action) =>
        action.text.key === "Shift · Genie - Powers Unleashed onto Genie - On the Job · 6 ink",
    )!;
    const cmd = registry.command(
      buildInteractionSubmission({ view: registry.view, action, values: {} }),
    )!;
    const server = engine.getServerEngine();
    expect(server.dispatch(cmd.move, player.getClientPlayerId(), cmd.args).success).toBe(true);
    for (const role of ["playerOne", "playerTwo", "spectator"] as const) {
      const client = engine.getEngineForView(role);
      const table = projectLorcanaTable(
        client.getBoard(),
        client.getClientPlayerId() ?? null,
        () => undefined,
      );
      const entries = lorcanaPublicLog(server.getMoveLogHistory(), table);
      expect(
        entries.find((entry) => entry.sourceKey === "lorcana.move.playCard.shift")?.message,
      ).toBe("Player 1 · Played Genie - Powers Unleashed by shifting onto Genie - On the Job.");
    }
  } finally {
    await engine.dispose();
  }
});

test("late hosted history preserves newer turns and repeated lines within one move", () => {
  const log = {
    moveType: "passTurn",
    playerId: "one",
    timestamp: 100,
    public: [{ key: "lorcana.move.passTurn", values: {} }],
  };
  const bootstrap = mergeHostedLogs(new Map(), [{ stateVersion: 1, data: log }]);
  const live = mergeHostedLogs(bootstrap, [
    { stateVersion: 3, log },
    { stateVersion: 3, log },
  ]);
  const restored = mergeHostedLogs(live, [
    { stateVersion: 1, log },
    { stateVersion: 2, log },
    { stateVersion: 3, log },
  ]);
  expect([...restored.keys()]).toEqual([1, 2, 3]);
  expect([...restored.values()].map((rows) => rows.length)).toEqual([1, 1, 2]);
});
