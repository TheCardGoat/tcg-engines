import { expect, test } from "bun:test";
import { HubworldTestEngine } from "../../testing/test-engine";
import { approach, passReactions } from "../../testing/registered";
const instant = { phase: "instant" } as const;
test("p22 · Transit Station changes its active cost with its row, and Safety Squad Booth stacks only beside an obstacle or agent", () => {
  const game = HubworldTestEngine.create({
    grid: {
      0: { card: "PRC-046", forged: true },
      1: { card: "PRC-050", forged: true },
      2: { card: "PRC-103", forged: true },
      3: { card: "PRC-050", forged: true },
      4: { card: "PRC-017", forged: true },
      5: { card: "PRC-046", forged: true },
    },
  });
  const p = game.playerOne;
  expect(p.board.grid[0]).toMatchObject({ scrapCost: 5, barrierCost: 4 });
  expect(p.board.grid[4]?.barrierCost).toBe(4);
  expect(p.board.grid[2]?.barrierCost).toBe(0);
  expect(p.board.grid[5]).toMatchObject({ scrapCost: 1, barrierCost: 4 });
  p.shift(5, 8);
  expect(p.board.grid[8]).toMatchObject({ scrapCost: 1, barrierCost: 2 });
});

test("pp18,22 · Job Boards reduce the price to forge an adjacent facedown card without revealing it or reducing cost below zero", () => {
  for (const adjacent of [false, true]) {
    const game = HubworldTestEngine.create(
      {
        shards: 0,
        grid: {
          0: { card: "PRC-046" },
          1: { card: "PRC-107", forged: adjacent },
          3: { card: "PRC-107", forged: adjacent },
          4: { card: "PRC-107", forged: true },
        },
      },
      {},
      instant,
    );
    expect(game.playerTwo.view.players[0].grid[0]?.shardCost).toBeUndefined();
    expect(game.playerOne.board.grid[0]?.shardCost).toBe(adjacent ? 0 : 1);
    if (adjacent) game.playerOne.forge("PRC-046");
    else expect(() => game.playerOne.forge("PRC-046")).toThrow();
    expect(game.playerOne.board.shards).toBe(0);
    expect(game.playerTwo.view.players[0].grid[0]?.forged).toBe(adjacent);
  }
});

test("pp17,22 · each forged Hoarder’s Array grants a Council space, even if exhausted", () => {
  for (const forged of [true, false]) {
    const game = HubworldTestEngine.create(
      {
        actions: 0,
        council: Array<string>(6).fill("PRC-033"),
        network: ["PRC-034"],
        grid: {
          0: { card: "PRC-099", forged },
          1: { card: "PRC-099", forged: true, exhausted: true },
        },
      },
      { actions: 0, council: [] },
      instant,
    );
    game.passWindow();
    expect(game.playerOne.board.council).toHaveLength(7);
    expect(game.playerOne.view.phase).toBe(forged ? "instant" : "refresh");
    expect(game.playerOne.view.round).toBe(forged ? 2 : 1);
  }
});

test("pp20–22 · Canalside Bazaar checks current heat even when discovered outside a grid", () => {
  for (const heat of [1, 2]) {
    const game = HubworldTestEngine.create(
      { actionsTaken: 1, heat: 2, shards: 2 },
      { heat, network: ["PRC-101"] },
    );
    approach(game);
    game.passWindow();
    game.playerOne.choose("skipHeat");
    passReactions(game);
    expect(game.playerOne.view.engaged?.scrapCost).toBe(heat === 1 ? 6 : 2);
    expect(game.playerOne.view.moves.some((m) => m.kind === "take")).toBe(heat === 2);
  }
});
