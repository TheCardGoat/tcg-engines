import { expect, test } from "bun:test";
import { botStrategies, chooseBotMove, type BotStrategy } from "./bot";
import { HubworldTestEngine } from "./testing/test-engine";

function act(game: HubworldTestEngine, strategy: BotStrategy) {
  const { playerOne } = game;
  const move = chooseBotMove(playerOne.view, strategy, () => 0)!;
  playerOne.choose(move.id);
  return move;
}

function finishDelve(game: HubworldTestEngine, strategy: BotStrategy) {
  for (let i = 0; i < 80; i++) {
    const v = game.playerOne.view;
    if (v.winner !== null) return v.winner;
    if (v.actor === 0) act(game, strategy);
    else if (v.phase === "instant" || v.phase === "reaction") game.playerTwo.pass();
    else throw new Error("Unexpected defender decision: " + v.prompt);
  }
  throw new Error("Delve did not finish");
}

for (const strategy of botStrategies) {
  test(strategy + " shifts a ready card, then captures after the rival acts", () => {
    const game = HubworldTestEngine.create(
      {
        actions: 2,
        actionsTaken: 1,
        shards: 5,
        score: ["PRC-026", "PRC-027"],
        council: [],
        grid: { 4: { card: "PRC-034" } },
      },
      { grid: { 2: { card: "PRC-013", forged: true } }, council: [] },
    );
    expect(act(game, strategy)).toMatchObject({ kind: "shift", from: 4, slot: 3 });
    game.passWindow();
    game.playerTwo.gainShard();
    game.passWindow();
    expect(act(game, strategy).id).toBe("delve:network");
    expect(finishDelve(game, strategy)).toBe(0);
  });

  test(strategy + " gains the last shard for a known capture", () => {
    const game = HubworldTestEngine.create(
      { actions: 2, actionsTaken: 1, shards: 5, score: ["PRC-013", "PRC-027"], council: [] },
      { grid: { 0: { card: "PRC-029", forged: true } }, council: [] },
    );
    expect(act(game, strategy).kind).toBe("gain");
    game.passWindow();
    game.playerTwo.gainShard();
    game.passWindow();
    expect(act(game, strategy).id).toBe("delve:archives");
    expect(finishDelve(game, strategy)).toBe(0);
  });

  test(strategy + " uses Rush during its last delve to pay the winning cipher", () => {
    const game = HubworldTestEngine.create(
      {
        actions: 1,
        actionsTaken: 1,
        shards: 9,
        score: ["PRC-026", "PRC-027"],
        council: ["PRC-029"],
      },
      { grid: { 2: { card: "PRC-013", forged: true } }, council: [] },
    );
    expect(act(game, strategy).id).toBe("delve:network");
    game.playerTwo.pass();
    const rush = act(game, strategy);
    expect(rush.kind).toBe("rush");
    expect(rush.slot! % 3).toBe(0);
    expect(game.playerOne.board.shards).toBe(5);
    expect(finishDelve(game, strategy)).toBe(0);
  });
}

function discoverAndLeave(game: HubworldTestEngine, district: "archives" | "council") {
  game.playerOne.delve(district);
  for (let i = 0; i < 3; i++) {
    game.passWindow();
    game.playerOne.choose("continue");
  }
  game.passWindow();
  game.playerOne.choose("skipHeat");
  while (game.playerOne.view.phase === "scrap") game.playerOne.choose("leave");
  game.passWindow(); // breach reaction
  game.passWindow(); // main action window
}

for (const district of ["archives", "council"] as const) {
  test(
    "remembers a shuffled " + district + " as unordered faces and uses it for the next delve",
    () => {
      const game = HubworldTestEngine.create(
        { actionsTaken: 1, shards: 7, score: ["PRC-027", "PRC-026"] },
        {
          heat: 2,
          council: [],
          [district]: ["PRC-016", "PRC-143"],
          network: ["PRC-144", "PRC-144"],
        },
      );
      discoverAndLeave(game, district);
      game.playerTwo.draw();
      game.passWindow();
      const enemy = game.playerOne.view.players[1];
      expect(enemy.knownDistricts?.[district]?.map((c) => c.id)).toEqual(["PRC-016", "PRC-143"]);
      expect(enemy[district].every((c) => c.definition === null)).toBe(true);
      for (const strategy of botStrategies)
        expect(chooseBotMove(game.playerOne.view, strategy)?.id).toBe("delve:" + district);
    },
  );
}

test("a facedown Council departure cannot reveal which remembered face left", () => {
  const afterStage = (id: string) => {
    const game = HubworldTestEngine.create(
      { actionsTaken: 1 },
      { heat: 2, council: ["PRC-016", "PRC-089"] },
    );
    discoverAndLeave(game, "council");
    game.playerTwo.stage(id, 0);
    const enemy = game.playerOne.view.players[1];
    expect(enemy.grid[0]?.definition).toBeNull();
    return enemy.knownDistricts?.council;
  };
  expect(afterStage("PRC-016")).toEqual([]);
  expect(afterStage("PRC-089")).toEqual([]);
});

test("Rush blocks a rival's winning Archives breach only when its barrier can hold", () => {
  for (const shards of [0, 2]) {
    const game = HubworldTestEngine.create(
      { actionsTaken: 1, shards, score: ["PRC-013", "PRC-016"], council: [], seeker: "PRC-003" },
      { heat: 1, council: ["PRC-029"], archives: ["PRC-026"] },
    );
    game.playerOne.delve("archives");
    const v = game.playerTwo.view;
    for (const strategy of botStrategies) {
      const m = chooseBotMove(v, strategy)!;
      if (shards === 0) expect(m).toMatchObject({ kind: "rush", slot: 0 });
      else expect(m.kind).not.toBe("rush");
    }
    if (shards === 0) {
      game.playerTwo.choose(chooseBotMove(v)!.id);
      game.passWindow(); // stage reaction
      game.passWindow(); // approach
      game.playerOne.choose("confront");
      expect(game.playerOne.view.moves.map((m) => m.kind)).toEqual(["retreat"]);
    }
  }
});

test("abandons a two-action setup if the rival can secure a visible third agent first", () => {
  const opening = (rivalActions: number) =>
    HubworldTestEngine.create(
      {
        actions: 2,
        actionsTaken: 1,
        shards: 5,
        score: ["PRC-016", "PRC-029"],
        council: [],
        grid: { 4: { card: "PRC-027", forged: true }, 5: { card: "PRC-033" } },
      },
      {
        actions: rivalActions,
        actionsTaken: 1,
        score: ["PRC-016", "PRC-029"],
        shards: 8,
        grid: { 2: { card: "PRC-019", forged: true } },
        council: [],
      },
    );
  for (const strategy of botStrategies) {
    expect(chooseBotMove(opening(0).playerOne.view, strategy)?.kind).toBe("shift");
    expect(chooseBotMove(opening(2).playerOne.view, strategy)?.kind).not.toBe("shift");
  }
});

test("repeat discoveries do not double count a shuffled Council card", () => {
  const game = HubworldTestEngine.create({ actionsTaken: 1 }, { heat: 1, council: ["PRC-016"] });
  discoverAndLeave(game, "council");
  game.playerTwo.gainShard();
  game.passWindow();
  discoverAndLeave(game, "council");
  expect(game.playerOne.view.players[1].knownDistricts?.council?.map((c) => c.id)).toEqual([
    "PRC-016",
  ]);
});
