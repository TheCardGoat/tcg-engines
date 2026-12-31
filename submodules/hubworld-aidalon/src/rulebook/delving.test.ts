import { expect, test } from "bun:test";
import { HubworldTestEngine } from "../testing/test-engine";

// Rulebook p.20, Encountering a Grid Slot. Each scenario enters the encounter through a delve.
for (const [forged, exhausted, expected] of [
  [true, false, ["confront"]],
  [true, true, ["avoid", "confront"]],
  [false, true, ["avoid", "discover"]],
  [false, false, ["avoid", "discover"]],
] as const) {
  test(`p20 · encounter choices with forged=${forged} and exhausted=${exhausted}`, () => {
    const game = HubworldTestEngine.create(
      { actionsTaken: 1 },
      {
        grid: { 0: { card: "Barbican Gate", forged, exhausted } },
      },
    );
    game.playerOne.delve("archives");
    expect(game.playerTwo.view.actor).toBe(1);
    game.passWindow();
    expect(game.playerOne.view.moves.map((m) => m.kind)).toEqual([...expected]);
    expect(game.playerOne.view.players[1].grid[0]?.definition?.name).toBe(
      forged ? "Barbican Gate" : undefined,
    );
  });
}

// Rules Hub, Barrier Cost. A printed zero still offers the choice to stop.
test("p20 · a defender may forge during approach and a zero barrier still requires a decision", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1, shards: 0 },
    {
      grid: { 2: { card: "Silent Interrogator" } },
    },
  );
  const { playerOne, playerTwo } = game;
  playerOne.delve("network");
  playerTwo.forge("Silent Interrogator");
  game.passWindow();
  playerOne.choose("confront");
  expect(playerOne.view.moves.map((m) => m.kind)).toEqual(["payBarrier", "retreat"]);
  playerOne.choose("payBarrier");
  expect(playerOne.board.shards).toBe(0);
  expect(playerOne.view.moves.map((m) => m.kind)).toEqual(["leave"]);
});

/** Travel through three empty slots. Each slot and the district open their own window. */
function reachDistrict(game: HubworldTestEngine, district: "archives" | "council" | "network") {
  const { playerOne, playerTwo } = game;
  playerOne.delve(district);
  for (const row of [0, 1, 2]) {
    expect(playerTwo.view).toMatchObject({ phase: "instant", actor: 1, delve: { row, district } });
    game.passWindow();
    expect(playerOne.view.phase).toBe("passSlot");
    playerOne.choose("continue");
  }
  expect(playerTwo.view).toMatchObject({ phase: "instant", actor: 1, delve: { row: 3, district } });
  game.passWindow();
  expect(playerOne.view.phase).toBe("heat");
}

test("pp19–20 · retreat after passing a slot ends the action before any breach", () => {
  const game = HubworldTestEngine.create({ actionsTaken: 1 });
  const p = game.playerOne;
  p.delve("archives");
  expect(() => p.choose("retreat")).toThrow();
  game.passWindow();
  p.choose("retreat");
  expect(p.view).toMatchObject({ phase: "instant", delve: null });
  expect(game.playerTwo.board.heat).toBe(0);
  expect(p.board.actions).toBe(2);
  game.passWindow();
  expect(game.playerTwo.view.actor).toBe(1);
});

for (const shards of [0, 5]) {
  test(`p20 · confronting a barrier with ${shards} shards permits ending the delve before paying scrap`, () => {
    const game = HubworldTestEngine.create(
      { actionsTaken: 1, shards },
      {
        grid: { 0: { card: "Barbican Gate", forged: true } },
      },
    );
    const { playerOne, playerTwo } = game;
    playerOne.delve("archives");
    game.passWindow();
    playerOne.choose("confront");
    playerTwo.choose("trigger"); // With no forged card to exhaust, the defender gains two shards.
    expect(playerTwo.board.shards).toBe(7);
    expect(playerOne.view.phase).toBe("barrier");
    expect(playerOne.view.moves.some((m) => m.kind === "payBarrier")).toBe(shards >= 1);
    expect(() => playerOne.choose("take")).toThrow();
    playerOne.choose("retreat");
    expect(playerOne.board.shards).toBe(shards);
    expect(playerTwo.board.grid[0]?.definition?.name).toBe("Barbican Gate");
    expect(playerOne.view.delve).toBeNull();
  });
}

test("p20 · discovering a hidden card skips its barrier and leaving it preserves its state", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1, shards: 0 },
    {
      grid: { 0: { card: "Barbican Gate", exhausted: true } },
    },
  );
  const { playerOne, playerTwo } = game;
  playerOne.delve("archives");
  game.passWindow();
  playerOne.choose("discover");
  expect(playerOne.view.engaged?.definition?.name).toBe("Barbican Gate");
  playerTwo.choose("trigger");
  expect(playerTwo.board.shards).toBe(6);
  expect(playerOne.view.moves.map((m) => m.kind)).toEqual(["leave"]);
  playerOne.choose("leave");
  expect(playerOne.view.players[1].grid[0]).toMatchObject({
    definition: null,
    forged: false,
    exhausted: true,
  });
});

test("pp7,19–21 · securing one agent continues the delve and securing a third wins immediately", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1, score: ["Ulin Marr"], shards: 6 },
    { heat: 2, network: ["Rory & Bug", "Kryzar the Rat"] },
  );
  const p = game.playerOne;
  reachDistrict(game, "network");
  p.choose("skipHeat").choose("take");
  expect(p.board.score).toHaveLength(2);
  expect(p.board.shards).toBe(4);
  expect(p.view).toMatchObject({
    winner: null,
    engaged: { definition: { name: "Kryzar the Rat" } },
  });
  p.choose("take");
  expect(p.board.shards).toBe(0);
  expect(p.board.score).toHaveLength(3);
  expect(p.view).toMatchObject({ phase: "finished", winner: 0, moves: [] });
});

test("p21 · paying for heat uses the old heat plus one and sets the number of Network discoveries", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1, shards: 2 },
    {
      heat: 1,
      network: ["Cooling Off", "Bold New Flavor", "Shardwinner"],
    },
  );
  const { playerOne, playerTwo } = game;
  reachDistrict(game, "network");
  playerOne.choose("heat");
  expect([playerOne.board.shards, playerTwo.board.heat]).toEqual([0, 2]);
  expect(playerOne.view.engaged?.definition?.name).toBe("Cooling Off");
  expect(playerOne.view.moves.map((m) => m.kind)).toEqual(["leave"]);
  expect(playerTwo.board.networkCount).toBe(2);
  playerOne.choose("leave");
  expect(playerTwo.view.setAside.map((c) => c.definition?.name)).toEqual([
    "Cooling Off",
    "Bold New Flavor",
  ]);
  playerOne.choose("leave");
  expect(playerTwo.board.networkCount).toBe(3);
  expect(playerOne.view.players[1].knownNetwork?.map((c) => c.name)).toEqual([
    "Cooling Off",
    "Bold New Flavor",
  ]);
  expect(playerOne.view.setAside).toEqual([]);
  expect(playerOne.view.phase).toBe("reaction");
  game.passWindow(); // Both decline breach reactions.
  game.passWindow();
  playerTwo.draw();
  expect(playerTwo.board.council.at(-1)?.definition?.name).toBe("Cooling Off");
});

for (const district of ["council", "archives"] as const) {
  test(`pp21,30 · a ${district} breach samples without replacement, stops at the zone size and returns the cards`, () => {
    const firstDiscoveries = new Set<string>();
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const game = HubworldTestEngine.create(
        { actionsTaken: 1, shards: 0 },
        {
          heat: 3,
          [district]: ["Cooling Off", "Bold New Flavor"],
        },
        { seed },
      );
      const { playerOne, playerTwo } = game;
      const original = playerTwo.board[district].map((c) => c.id).sort();
      reachDistrict(game, district);
      expect(() => playerOne.choose("heat")).toThrow();
      playerOne.choose("skipHeat");
      const first = playerOne.view.engaged!;
      firstDiscoveries.add(first.id);
      expect(playerTwo.view.engaged?.id).toBe(first.id);
      expect(playerOne.view.moves.some((m) => m.kind === "take")).toBe(district === "archives");
      playerOne.choose("leave");
      expect(playerOne.view.engaged?.id).not.toBe(first.id);
      expect(playerTwo.board[district]).toHaveLength(0);
      playerOne.choose("leave");
      expect(playerOne.view.phase).toBe("reaction");
      expect(playerTwo.board[district].map((c) => c.id).sort()).toEqual(original);
      expect(playerOne.view.players[1][district].every((c) => c.definition === null)).toBe(true);
    }
    expect(firstDiscoveries.size).toBe(2);
  });
}

test("pp21–22,30 · Archives waives shard costs but requires a payable cipher before securing an agent", () => {
  for (const canPay of [false, true]) {
    const game = HubworldTestEngine.create(
      { actionsTaken: 1, shards: 0, grid: { 0: { card: "Shardwinner", exhausted: !canPay } } },
      { heat: 1, archives: ["Sergeant Cole"] },
    );
    const p = game.playerOne;
    reachDistrict(game, "archives");
    p.choose("skipHeat");
    expect(p.view.moves.some((m) => m.kind === "take")).toBe(canPay);
    if (canPay) {
      p.choose("take");
      expect(p.board.score).toHaveLength(0);
      p.chooseSlot(0);
      expect(p.board.grid[0]?.exhausted).toBe(true);
      expect(p.board.score[0]?.definition?.name).toBe("Sergeant Cole");
      expect(p.board.shards).toBe(0);
    } else {
      expect(() => p.choose("take")).toThrow();
      p.choose("leave");
      expect(game.playerTwo.board.archives).toHaveLength(1);
    }
  }
});

test("p21 · a breach with zero heat completes and can trigger a breach reaction", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1, council: ["Bold New Flavor"] },
    { heat: 0 },
  );
  reachDistrict(game, "network");
  game.playerOne.choose("skipHeat");
  expect(game.playerOne.view.engaged).toBeNull();
  expect(game.playerTwo.view).toMatchObject({ phase: "reaction", actor: 1 });
  game.playerTwo.pass();
  game.playerOne.use("Bold New Flavor");
  expect(game.playerOne.board.shards).toBe(8);
  game.passWindow();
  expect(game.playerOne.view.delve).toBeNull();
});

test("pp20,30 · a source has no barrier, and its scrap cost includes applicable grid modifiers", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1, shards: 7 },
    {
      grid: {
        2: { card: "Shardwinner", forged: true },
        5: { card: "Dragon’s Hoard", forged: true },
      },
    },
  );
  const { playerOne, playerTwo } = game;
  playerOne.delve("network");
  game.passWindow();
  playerOne.choose("confront");
  expect(playerOne.view.phase).toBe("scrap");
  playerOne.choose("take");
  expect(playerOne.board.shards).toBe(0);
  expect(playerTwo.board.scrap[0]?.definition?.name).toBe("Shardwinner");
  expect(playerOne.view.phase).toBe("passSlot");
});

test("pp21,30 · an Archives moment can be scrapped with zero shards", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1, shards: 0 },
    { heat: 1, archives: ["Cooling Off"] },
  );
  reachDistrict(game, "archives");
  game.playerOne.choose("skipHeat").choose("take");
  expect(game.playerOne.board.shards).toBe(0);
  expect(game.playerTwo.board.archives).toEqual([]);
  expect(game.playerOne.view.players[1].scrap[0]?.definition?.name).toBe("Cooling Off");
});
