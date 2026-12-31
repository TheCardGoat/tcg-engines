import { expect, test } from "bun:test";
import { HubworldTestEngine } from "../testing/test-engine";

// Rulebook p.17. Refresh Phase step 3 is simultaneous.
for (const emptySeat of [0, 1] as const) {
  test(`p17 · the rival of player ${emptySeat + 1} still draws when the empty Network ends the game`, () => {
    const empty = { network: [], council: [], actions: 0 };
    const last = { network: ["Bold New Flavor"], council: [], actions: 0 };
    const game = HubworldTestEngine.create(
      emptySeat === 0 ? empty : last,
      emptySeat === 1 ? empty : last,
      { phase: "instant", firstPlayer: emptySeat },
    );
    game.passWindow();
    const winner = emptySeat === 0 ? game.playerTwo : game.playerOne;
    expect(winner.view.winner).toBe(winner.seat);
    expect(winner.board.networkCount).toBe(0);
    expect(winner.board.council.map((c) => c.definition?.name)).toEqual(["Bold New Flavor"]);
    expect(winner.view.moves).toEqual([]);
  });
}

// Rulebook pp.14 and 19. The restriction applies to each player's first action of the game.
test("p19 · the new first player can delve on their first action of round two", () => {
  const game = HubworldTestEngine.create({ council: [] }, { council: [] });
  const { playerOne, playerTwo } = game;
  for (let turn = 0; turn < 3; turn++) {
    playerOne.gainShard();
    game.passWindow();
    playerTwo.gainShard();
    game.passWindow();
  }
  expect(playerTwo.view).toMatchObject({ round: 2, firstPlayer: 1, phase: "instant" });
  game.passWindow();
  playerTwo.delve("council");
  expect(playerOne.view.delve).toEqual({ attacker: 1, district: "council", row: 0 });
});

// Rules Hub, Tiebreakers. Both Networks are necessarily empty at this tie.
test("p17 · each remaining tiebreaker decides a simultaneous failed refresh draw", () => {
  const empty = { network: [], council: [], actions: 0 };
  const hidden = { card: "Shardwinner" };
  const forged = { ...hidden, forged: true };
  const agent = { card: "Sergeant Cole", forged: true };
  for (const [one, two] of [
    [{ score: ["Rory & Bug"] }, { grid: { 1: agent } }],
    [{ grid: { 1: agent }, heat: 4 }, {}],
    [{}, { heat: 1, grid: { 1: forged } }],
    [{ grid: { 1: forged } }, { grid: { 1: hidden, 2: hidden } }],
    [{ grid: { 1: hidden } }, { council: ["Cooling Off"] }],
    [{ council: ["Cooling Off"] }, { shards: 8 }],
    [{ shards: 8 }, {}],
  ] as const) {
    const game = HubworldTestEngine.create(
      { ...empty, ...one },
      { ...empty, ...two },
      { phase: "instant", firstPlayer: 1 },
    );
    game.passWindow();
    expect(game.playerOne.view.winner).toBe(0);
  }
  const game = HubworldTestEngine.create(empty, empty, { phase: "instant", firstPlayer: 1 });
  game.passWindow();
  expect(game.playerTwo.view.winner).toBe(1);
});

test("p14 · players alternate actions and each must take a non-delve first action", () => {
  const game = HubworldTestEngine.start();
  const { playerOne, playerTwo } = game;
  playerOne.keepOpeningHand();
  playerTwo.keepOpeningHand();
  game.passWindow();
  expect(() => playerOne.delve("archives")).toThrow("Unavailable");
  playerOne.gainShard();
  game.passWindow();
  expect(() => playerTwo.delve("archives")).toThrow("Unavailable");
  playerTwo.draw();
  game.passWindow();
  expect(playerOne.view.moves.filter((m) => m.kind === "delve")).toHaveLength(3);
  expect([playerOne.board.actions, playerTwo.board.actions]).toEqual([2, 2]);
});

test("p18 · using an instant leaves the controller a fresh opportunity after the opponent passes", () => {
  const { playerOne, playerTwo } = HubworldTestEngine.create({}, {}, { phase: "instant" });
  playerOne.collect("Abnus Orzo");
  expect(playerOne.board.seeker.exhausted).toBe(true);
  expect(playerOne.view.moves.find((m) => m.kind === "pass")?.label).toBe("Finish using instants");
  playerOne.pass();
  expect(playerTwo.view.moves.find((m) => m.kind === "pass")?.label).toBe("Pass instant priority");
  playerTwo.pass();
  expect(playerOne.view).toMatchObject({ phase: "instant", actor: 0 });
  playerOne.pass();
  expect(playerOne.view.phase).toBe("action");
});

test("p16 · shift swaps orthogonal slots and preserves card states", () => {
  const { playerOne } = HubworldTestEngine.create({
    grid: {
      0: { card: "Ttakjaw Hive", forged: true, exhausted: true, tokens: 2 },
      1: { card: "Shardwinner" },
    },
  });
  expect(playerOne.view.moves.filter((m) => m.from === 0).map((m) => m.slot)).toEqual([1, 3]);
  playerOne.shift(0, 1);
  expect(playerOne.board.grid[1]).toMatchObject({
    definition: { name: "Ttakjaw Hive" },
    exhausted: true,
    forged: true,
    tokens: 2,
  });
  expect(playerOne.board.grid[0]?.definition?.name).toBe("Shardwinner");
});

test("pp14,16–18 · the player with actions remaining continues after each instant window, including the final one", () => {
  const game = HubworldTestEngine.create({ actions: 2, council: [], network: [] }, { actions: 0 });
  const { playerOne, playerTwo } = game;
  expect(() => playerOne.pass()).toThrow();
  expect(() => playerOne.draw()).toThrow();
  playerOne.gainShard();
  expect(playerOne.board.actions).toBe(1);
  game.passWindow();
  expect(playerOne.view).toMatchObject({ phase: "action", actor: 0 });
  playerOne.gainShard();
  expect(playerOne.board.actions).toBe(0);
  expect(playerTwo.board.actions).toBe(0);
  expect(playerOne.view).toMatchObject({ phase: "instant", winner: null });
  playerOne.collect("Abnus Orzo");
  expect(playerOne.board.shards).toBe(8);
  game.passWindow();
  expect(playerTwo.view.winner).toBe(1);
});

test("pp14–17 · draw moves the top card to Council and an action moment pays both costs before its effect", () => {
  const game = HubworldTestEngine.create(
    { council: [], network: ["Cooling Off", "Shardwinner"], heat: 1 },
    { actions: 0 },
  );
  const p = game.playerOne;
  p.draw();
  expect(p.board.council.map((c) => c.definition?.name)).toEqual(["Cooling Off"]);
  expect(p.board.actions).toBe(2);
  game.passWindow();
  p.use("Cooling Off");
  expect(p.board).toMatchObject({ actions: 1, shards: 4, heat: 1, council: [], scrap: [] });
  expect(game.playerTwo.view.setAside[0]?.definition?.name).toBe("Cooling Off");
  p.choose("effect:player:0");
  expect(p.board.heat).toBe(0);
  expect(p.board.council[0]?.definition?.name).toBe("Shardwinner");
  expect(p.board.scrap[0]?.definition?.name).toBe("Cooling Off");
});

test("pp17–18 · refresh applies resource limits, archives each chosen excess card, readies cards and passes first player", () => {
  const fixture = {
    actions: 0,
    council: Array<string>(5).fill("Barbican Gate"),
    network: ["Cooling Off", "Bold New Flavor"],
  };
  const game = HubworldTestEngine.create(
    { ...fixture, shards: 12, grid: { 7: { card: "Shardwinner", exhausted: true } } },
    { ...fixture, shards: 2 },
    { phase: "instant", firstPlayer: 1 },
  );
  const { playerOne, playerTwo } = game;
  // Over the limit is legal during the round. Exhaust the other seeker's collection before refresh.
  expect(playerOne.board.shards).toBe(12);
  playerTwo.collect("Chairman Bo Pax");
  game.passWindow();
  expect(playerTwo.view).toMatchObject({ actor: 1, phase: "refresh", round: 1 });
  expect(playerTwo.board.seeker.exhausted).toBe(true);
  expect(playerOne.board.grid[7]?.exhausted).toBe(true);
  expect([playerOne.board.shards, playerTwo.board.shards]).toEqual([10, 3]);
  const discards = playerTwo.board.council.slice(-2);
  for (const card of discards) playerTwo.choose(`archive:${card.id}`);
  expect(playerTwo.board.archives.map((c) => c.id)).toEqual(discards.map((c) => c.id));
  expect(playerOne.view.actor).toBe(0);
  playerOne.choose(`archive:${playerOne.board.council[0].id}`);
  for (const p of [playerOne, playerTwo]) {
    expect(p.board.actions).toBe(3);
    expect(p.board.council).toHaveLength(5);
    expect(p.board.seeker.exhausted).toBe(false);
  }
  expect(playerOne.board.grid[7]?.exhausted).toBe(false);
  expect(playerOne.view).toMatchObject({ phase: "instant", actor: 0, firstPlayer: 0, round: 2 });
});

test("pp14,17,22 · a seeker action needs its printed condition and can only resolve in its controller's action window", () => {
  const game = HubworldTestEngine.create(
    { seeker: "Goldie Xin", heat: 1, network: ["Cooling Off"] },
    { heat: 2 },
    { phase: "instant" },
  );
  const p = game.playerOne;
  expect(() => p.use("Goldie Xin")).toThrow();
  game.passWindow();
  p.use("Goldie Xin");
  expect(p.board).toMatchObject({
    actions: 2,
    shards: 7,
    seeker: { exhausted: true },
    networkCount: 0,
  });
  expect(p.board.council.at(-1)?.definition?.name).toBe("Cooling Off");
  const sameHeat = HubworldTestEngine.create({ seeker: "Goldie Xin", heat: 2 }, { heat: 2 });
  expect(() => sameHeat.playerOne.use("Goldie Xin")).toThrow();
});
