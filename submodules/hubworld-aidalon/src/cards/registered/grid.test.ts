import { expect, test } from "bun:test";
import { HubworldTestEngine } from "../../testing/test-engine";
import { approach, engage, passReactions } from "../../testing/registered";
const instant = { phase: "instant" } as const;
const gate = { card: "PRC-033", forged: true };
const hidden = { card: "PRC-047" };
const face = (id: string) => ({ card: id, forged: true });

test("pp18,22 · Curator Eido archives from Council and shifts only a facedown card one slot", () => {
  const game = HubworldTestEngine.create(
    { seeker: "PRC-006", council: ["PRC-033"], grid: { 0: hidden, 1: gate } },
    {},
    instant,
  );
  const p = game.playerOne;
  p.use("PRC-006").chooseCard("PRC-033");
  expect(p.board.seeker.exhausted).toBe(true);
  expect(p.board.archives[0].definition?.id).toBe("PRC-033");
  expect(() => p.chooseSlot(1)).toThrow();
  p.chooseSlot(0);
  expect(() => p.chooseSlot(4)).toThrow();
  p.chooseSlot(1);
  expect(p.board.grid[0]?.definition?.id).toBe("PRC-033");
  expect(game.playerTwo.view.players[0].grid[1]?.definition).toBeNull();
});

test("p22 · Boss Bresloo checks current cost in both grids, keeps tokens and does not reveal the opposing facedown card", () => {
  const game = HubworldTestEngine.create(
    { grid: { 0: { card: "PRC-023" }, 1: face("PRC-072") } },
    {
      grid: {
        0: face("PRC-072"),
        1: face("PRC-107"),
        4: { ...face("PRC-044"), tokens: 2 },
        8: hidden,
      },
    },
    instant,
  );
  const p = game.playerOne;
  p.forge("PRC-023").use("PRC-023");
  expect(p.view.moves.map((m) => m.id)).toEqual([
    "effect:grid:1:0",
    "effect:grid:1:1",
    "effect:grid:1:4",
  ]);
  p.chooseSlot(4);
  expect(game.playerTwo.board.grid[4]).toMatchObject({
    tokens: 2,
    forged: false,
    exhausted: false,
  });
  expect(p.view.players[1].grid[4]?.definition).toBeNull();
});

test("p22 · Boss Bresloo can still exhaust a facedown opposing card when discovered in the grid", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1, grid: { 8: hidden } },
    { grid: { 0: { card: "PRC-023" } } },
  );
  engage(game, false);
  const p = game.playerTwo;
  p.triggerUnopposed();
  expect(JSON.stringify(p.view.moves)).not.toContain("PRC-047");
  p.chooseSlot(8);
  expect(game.playerOne.board.grid[8]).toMatchObject({ forged: false, exhausted: true });
});

test("pp18,22 · Guildmaster Yanos lowers the price only on the controller’s other grid cards", () => {
  const game = HubworldTestEngine.create(
    { shards: 0, grid: { 0: face("PRC-024"), 8: { card: "PRC-046" } } },
    { grid: { 4: { card: "PRC-046" } } },
    instant,
  );
  const p = game.playerOne;
  expect(p.board.grid[0]?.shardCost).toBe(3);
  expect(game.playerTwo.board.grid[4]?.shardCost).toBe(1);
  p.forge("PRC-046");
  expect(p.board.shards).toBe(0);
});

test("pp20–22 · the Guildmaster cipher requires a ready Council-path card, even on a free Archives take", () => {
  for (const exhausted of [true, false]) {
    const game = HubworldTestEngine.create(
      { actionsTaken: 1, grid: { 2: gate, 4: { ...hidden, exhausted } }, shards: 0 },
      { heat: 1, archives: ["PRC-024"] },
    );
    approach(game, "archives");
    game.passWindow();
    game.playerOne.choose("skipHeat");
    passReactions(game);
    const p = game.playerOne;
    if (exhausted) expect(() => p.choose("take")).toThrow();
    else {
      p.choose("take");
      expect(() => p.chooseSlot(2)).toThrow();
      p.chooseSlot(4);
      expect(p.board.grid[4]?.exhausted).toBe(true);
      expect(p.board.score[0]?.definition?.id).toBe("PRC-024");
    }
  }
});

test("pp18–19 · Maestro stages only while approaching the district, and its cipher transfers the defender’s heat", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1, council: ["PRC-033"], grid: { 5: face("PRC-031") } },
    { heat: 1, network: ["PRC-031"] },
    instant,
  );
  const p = game.playerOne;
  expect(() => p.use("PRC-031")).toThrow();
  game.passWindow();
  approach(game);
  game.playerTwo.pass();
  p.use("PRC-031").chooseCard("PRC-033").chooseSlot(2);
  expect(p.board.grid[2]?.forged).toBe(false);
  expect(p.board.grid[5]?.exhausted).toBe(true);
  passReactions(game);
  game.passWindow();
  p.choose("skipHeat");
  passReactions(game);
  p.choose("take");
  expect(p.board.heat).toBe(1);
  expect(game.playerTwo.board.heat).toBe(0);
  expect(p.board.score[0].definition?.id).toBe("PRC-031");
});

test("p22 · Vapor X spends one shard and swaps only two other cards with both states intact", () => {
  const game = HubworldTestEngine.create(
    {
      shards: 1,
      grid: { 1: face("PRC-032"), 2: hidden, 8: { ...gate, exhausted: true, tokens: 2 } },
    },
    {},
    instant,
  );
  const p = game.playerOne;
  p.use("PRC-032");
  expect(() => p.chooseSlot(1)).toThrow();
  p.chooseSlot(2);
  expect(() => p.chooseSlot(1)).toThrow();
  p.chooseSlot(8);
  expect(p.board.shards).toBe(0);
  expect(p.board.grid[1]?.exhausted).toBe(true);
  expect(p.board.grid[2]).toMatchObject({ forged: true, exhausted: true, tokens: 2 });
  expect(p.board.grid[8]?.forged).toBe(false);
});

test("p22 · Vapor X cipher swaps a front and back card before securing the agent", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1, grid: { 0: hidden, 4: gate, 7: gate } },
    { grid: { 0: { card: "PRC-032" } } },
  );
  engage(game, false);
  const p = game.playerOne;
  p.choose("take");
  expect(p.board.score).toHaveLength(0);
  expect(() => p.chooseSlot(4)).toThrow();
  p.chooseSlot(0);
  expect(() => p.chooseSlot(4)).toThrow();
  p.chooseSlot(7);
  expect(p.board.grid[0]?.forged).toBe(true);
  expect(p.board.grid[7]?.forged).toBe(false);
  expect(p.board.score).toHaveLength(1);
});

test("pp20,22 · Commuter Shuttle spends a cached shard and draws before the optional stage", () => {
  for (const decline of [true, false]) {
    const game = HubworldTestEngine.create(
      { actionsTaken: 1 },
      { council: [], network: ["PRC-033"], grid: { 0: { ...face("PRC-048"), tokens: 1 } } },
    );
    engage(game);
    const p = game.playerTwo;
    p.triggerUnopposed();
    expect(p.board.grid[0]?.tokens).toBe(0);
    expect(p.board.council).toHaveLength(1);
    expect(game.playerOne.view.players[1].council[0].definition).toBeNull();
    if (decline) p.choose("effect:done");
    else p.chooseCard("PRC-033").chooseSlot(0);
    passReactions(game);
    expect(p.view.phase).toBe(decline ? "barrier" : "passSlot");
    expect(p.board.council.length).toBe(decline ? 1 : 0);
  }
});

test("p22 · Canal Network loses its own engagement if a shift displaces it", () => {
  for (const forged of [true, false]) {
    const game = HubworldTestEngine.create(
      { actionsTaken: 1 },
      { grid: { 0: { card: "PRC-060", forged }, 3: hidden } },
    );
    engage(game, forged);
    const p = game.playerTwo;
    p.triggerUnopposed();
    if (forged) expect(() => p.chooseSlot(0)).toThrow();
    p.chooseSlot(3).chooseSlot(0);
    expect(p.view.engaged).toBeNull();
    passReactions(game);
    expect(p.view.phase).toBe("passSlot");
    expect(p.board.grid[3]?.definition?.id).toBe("PRC-060");
    expect(() => game.playerOne.choose("take")).toThrow();
  }
});

test("pp18,22 · Waterway Ferry and Emperor Drejj react separately to the same forge", () => {
  const game = HubworldTestEngine.create(
    { grid: { 0: { card: "PRC-057" }, 8: face("PRC-064") } },
    {},
    instant,
  );
  const p = game.playerOne;
  p.forge("PRC-057").use("PRC-057").chooseSlot(1).use("PRC-064").chooseSlot(5);
  expect(p.board.grid[1]?.definition?.id).toBe("PRC-057");
  expect(p.board.grid[5]?.definition?.id).toBe("PRC-064");
  expect(() => p.use("PRC-064")).toThrow();
});

test("p22 · Drejj requires a Council card and shifts a forged opposing card on discovery", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1, grid: { 7: gate, 0: hidden } },
    { council: ["PRC-033"], grid: { 0: { card: "PRC-064" } } },
  );
  engage(game, false);
  const p = game.playerTwo;
  p.triggerUnopposed().chooseCard("PRC-033");
  expect(() => p.chooseSlot(0)).toThrow();
  p.chooseSlot(7).chooseSlot(4);
  expect(game.playerOne.board.grid[4]?.forged).toBe(true);
  expect(p.board.archives).toHaveLength(1);
});

test("p22 · Silkline Skycab swaps the correct player’s cards and excludes itself", () => {
  for (const forged of [true, false]) {
    const game = HubworldTestEngine.create(
      { actionsTaken: 1, grid: { 1: gate, 6: hidden } },
      { grid: { 0: { card: "PRC-073", forged }, 1: gate, 6: hidden } },
    );
    engage(game, forged);
    const p = game.playerTwo;
    p.triggerUnopposed();
    expect(() => p.chooseSlot(0)).toThrow();
    p.chooseSlot(1).chooseSlot(6);
    expect(p.board.grid[1]?.forged).toBe(!forged);
    expect(game.playerOne.board.grid[1]?.forged).toBe(forged);
  }
});

test("p22 · Telemail Cluster opens the same public window regardless of hidden Council types", () => {
  for (const card of ["PRC-033", "PRC-143"]) {
    const game = HubworldTestEngine.create(
      { grid: { 0: { card: "PRC-102" } }, council: [card] },
      {},
      instant,
    );
    const p = game.playerOne;
    p.forge("PRC-102");
    expect(game.playerTwo.view.phase).toBe("reaction");
    expect(game.automaticPass).toBeUndefined();
    if (card === "PRC-143") expect(() => p.use("PRC-102")).toThrow();
    else {
      p.use("PRC-102").chooseCard(card).chooseSlot(8);
      expect(p.board.grid[8]?.definition?.id).toBe(card);
      expect(game.playerTwo.view.players[0].grid[8]?.definition).toBeNull();
    }
  }
});

test("p22 · Sweeping Scavenger reacts when shifted as the displaced card or swapped", () => {
  for (const swap of [true, false]) {
    const game = HubworldTestEngine.create(
      { grid: { 1: gate, 2: { ...face("PRC-106"), exhausted: true } }, council: ["PRC-158"] },
      {},
      swap ? instant : {},
    );
    const p = game.playerOne;
    if (swap) p.use("PRC-158").chooseSlot(1).chooseSlot(2);
    else p.shift(1, 2);
    expect(p.board.grid[1]?.exhausted).toBe(true);
    p.use("PRC-106");
    expect(p.board.grid[1]?.exhausted).toBe(false);
  }
});

test("pp20–22 · Sweeping Scavenger requires a highest-cost card that can actually be unforged", () => {
  for (const forged of [true, false]) {
    const game = HubworldTestEngine.create(
      { actionsTaken: 1, grid: { 3: gate, 4: { card: "PRC-072", forged } } },
      { grid: { 0: { card: "PRC-106" } } },
    );
    engage(game, false);
    const p = game.playerOne;
    if (!forged) expect(() => p.choose("take")).toThrow();
    else {
      p.choose("take");
      expect(() => p.chooseSlot(3)).toThrow();
      p.chooseSlot(4);
      expect(p.board.grid[4]?.forged).toBe(false);
    }
  }
});

test("pp18,22 · Tunnel Runners shifts itself once, Threading Through can move another card", () => {
  const game = HubworldTestEngine.create(
    { grid: { 1: face("PRC-108"), 4: gate }, council: ["PRC-146"] },
    {},
    instant,
  );
  const p = game.playerOne;
  p.use("PRC-108").chooseSlot(2);
  expect(p.board.grid[2]?.exhausted).toBe(true);
  expect(() => p.use("PRC-108")).toThrow();
  p.use("PRC-146").chooseSlot(4).chooseSlot(7);
  expect(p.board.grid[7]?.definition?.id).toBe("PRC-033");
  expect(p.board.shards).toBe(4);
});

test("p22 · Silkline Junction swaps only itself on forge", () => {
  const game = HubworldTestEngine.create(
    { grid: { 1: { card: "PRC-113" }, 8: gate } },
    {},
    instant,
  );
  const p = game.playerOne;
  p.forge("PRC-113").use("PRC-113");
  expect(p.view.moves.map((m) => m.slot)).toEqual([8]);
  p.chooseSlot(8);
  expect(p.board.grid[8]?.definition?.id).toBe("PRC-113");
});

test("pp14,17,22 · Rapid Growth stages one to three distinct cards in different slots", () => {
  const game = HubworldTestEngine.create({
    council: ["PRC-138", "PRC-033", "PRC-034", "PRC-047", "PRC-144"],
  });
  const p = game.playerOne;
  p.use("PRC-138");
  expect(() => p.choose("effect:done")).toThrow();
  expect(() => p.chooseCard("PRC-144")).toThrow();
  p.chooseCard("PRC-033").chooseSlot(6).chooseCard("PRC-034");
  expect(() => p.chooseSlot(6)).toThrow();
  p.chooseSlot(7).chooseCard("PRC-047").chooseSlot(8);
  expect(p.board.grid.slice(6).map((c) => c?.definition?.id)).toEqual([
    "PRC-033",
    "PRC-034",
    "PRC-047",
  ]);
  expect(p.board.actions).toBe(2);
  expect(p.board.council).toHaveLength(1);
  expect(p.board.scrap[0].definition?.id).toBe("PRC-138");
  passReactions(game);
  expect(p.view.phase).toBe("instant");
});

test("pp18,22 · Prefab Construction checks the net cost and fires forge reactions", () => {
  for (const shards of [0, 1]) {
    const game = HubworldTestEngine.create(
      {
        grid: { 0: { card: "PRC-072" }, 2: { card: "PRC-103" } },
        heat: 1,
        shards,
        council: ["PRC-145"],
      },
      {},
      instant,
    );
    const p = game.playerOne;
    p.use("PRC-145");
    if (shards) p.chooseSlot(0);
    else {
      expect(() => p.chooseSlot(0)).toThrow();
      p.chooseSlot(2).use("PRC-103");
    }
    expect(p.board.shards).toBe(0);
    expect(p.board.heat).toBe(shards);
  }
});

test("pp18,22 · Smooth Handoff can stage the returned card without carrying its old state", () => {
  const game = HubworldTestEngine.create(
    { grid: { 6: { ...gate, tokens: 2, exhausted: true } }, council: ["PRC-163"] },
    {},
    instant,
  );
  const p = game.playerOne;
  p.use("PRC-163").chooseSlot(6).chooseCard("PRC-033").chooseSlot(2);
  expect(p.board.grid[6]).toBeNull();
  expect(p.board.grid[2]).toMatchObject({ forged: false, exhausted: false, tokens: 0 });
  expect(p.board.council).toHaveLength(0);
});
