import { expect, test } from "bun:test";
import { HubworldTestEngine } from "../testing/test-engine";

// An "after" condition records what happened. Removing the card prevents a second discovery,
// but the second moment can still resolve its printed "if they do not" effect.
test("p22 · a second Likely a Trap can resolve after the first discovery scraps the staged card", () => {
  const { playerOne, playerTwo } = HubworldTestEngine.create({
    council: ["Barbican Gate", "Likely a Trap", "Likely a Trap"],
  });
  const [, firstTrap, secondTrap] = playerOne.board.council;
  playerOne.stage("Barbican Gate", 0).use(firstTrap);
  playerTwo.choose("effect:discover");
  playerOne.choose("skipTrigger");
  playerTwo.choose("take");
  expect(playerOne.board.grid[0]).toBeNull();
  playerOne.use(secondTrap);
  expect(playerOne.board.shards).toBe(8);
  expect(playerOne.board.scrap.map((c) => c.definition?.name)).toEqual([
    "Barbican Gate",
    "Likely a Trap",
    "Likely a Trap",
  ]);
});

test("p22 · Rush stages a forged card and cannot trigger Likely a Trap", () => {
  const { playerOne } = HubworldTestEngine.create(
    { council: ["Kryzar the Rat", "Likely a Trap"] },
    {},
    { phase: "instant" },
  );
  playerOne.rush("Kryzar the Rat", 1);
  expect(playerOne.board.grid[1]?.forged).toBe(true);
  expect(() => playerOne.use("Likely a Trap")).toThrow("Unavailable");
});

test("pp12,18,30 · a player can forge, collect, use an instant and play an instant moment in one opportunity", () => {
  const game = HubworldTestEngine.create(
    {
      shards: 5,
      council: ["Recalibrate"],
      network: ["Cooling Off"],
      grid: { 4: { card: "Gargala Larga" }, 5: { card: "Barbican Gate", exhausted: true } },
    },
    {},
    { phase: "instant" },
  );
  const p = game.playerOne;
  expect(() => p.collect("Gargala Larga")).toThrow();
  p.forge("Gargala Larga").forge("Barbican Gate");
  expect(p.board.grid[5]).toMatchObject({ forged: true, exhausted: true });
  expect(p.board.shards).toBe(1);
  p.collect("Abnus Orzo");
  expect(() => p.collect("Abnus Orzo")).toThrow();
  p.use("Gargala Larga");
  expect(p.board.seeker.exhausted).toBe(false);
  expect(p.board.grid[4]?.exhausted).toBe(true);
  p.use("Recalibrate").chooseSlot(5);
  expect(p.board.grid[5]).toMatchObject({ forged: false, exhausted: true });
  expect(p.board.council.map((c) => c.definition?.name)).toEqual(["Cooling Off"]);
  expect(p.board.scrap[0]?.definition?.name).toBe("Recalibrate");
  expect(p.board.actions).toBe(3);
  game.passWindow();
  expect(p.view.phase).toBe("action");
});

test("pp7,18,22 · a path-specific constant adds a collection icon and collection exhausts the source once", () => {
  const game = HubworldTestEngine.create(
    {
      grid: { 1: { card: "Shardwinner", forged: true }, 2: { card: "Shardwinner", forged: true } },
    },
    {},
    { phase: "instant" },
  );
  const p = game.playerOne;
  p.collect(p.board.grid[1]!);
  expect(p.board.shards).toBe(7);
  expect(() => p.collect(p.board.grid[1]!)).toThrow();
  p.collect(p.board.grid[2]!);
  expect(p.board.shards).toBe(8);
});

test("pp18,30 · an empty Network prevents a draw-only collection and leaves the seeker ready", () => {
  const { playerOne } = HubworldTestEngine.create(
    { seeker: "Chairman Bo Pax", network: [] },
    {},
    { phase: "instant" },
  );
  expect(() => playerOne.collect("Chairman Bo Pax")).toThrow();
  expect(playerOne.board.seeker.exhausted).toBe(false);
  expect(playerOne.view.winner).toBeNull();
});

test("pp17,22 · a forged agent can spend an action and fulfill its printed exhaustion cost", () => {
  const { playerOne } = HubworldTestEngine.create({
    council: ["Barbican Gate"],
    grid: { 8: { card: "Ulin Marr", forged: true } },
  });
  playerOne.use("Ulin Marr");
  expect(playerOne.board.actions).toBe(2);
  expect(playerOne.board.grid[8]?.exhausted).toBe(true);
  playerOne.chooseCard("Barbican Gate").chooseSlot(7).choose("effect:done");
  expect(playerOne.board.grid[7]).toMatchObject({
    definition: { name: "Barbican Gate" },
    forged: false,
    exhausted: false,
  });
});

test("pp22,30 · Cache is optional, stays on an unforged card and can add more shards when forged again", () => {
  for (const accept of [false, true]) {
    const game = HubworldTestEngine.create(
      {
        grid: { 0: { card: "Ttakjaw Hive" } },
        council: ["Recalibrate"],
        network: ["Cooling Off"],
        shards: 5,
      },
      {},
      { phase: "instant" },
    );
    const p = game.playerOne;
    p.forge("Ttakjaw Hive");
    if (accept) p.use("Ttakjaw Hive");
    game.passWindow();
    const cached = accept ? 2 : 0;
    expect(p.board.grid[0]?.tokens).toBe(cached);
    p.use("Recalibrate").chooseSlot(0);
    expect(p.board.grid[0]).toMatchObject({ forged: false, tokens: cached });
    p.forge("Ttakjaw Hive").use("Ttakjaw Hive");
    expect(p.board.grid[0]?.tokens).toBe(cached + 2);
    expect(p.board.shards).toBe(1);
  }
});

test("pp7,22–23 · Rush pays its own shard cost and the previously forged unique agent goes to the rival", () => {
  const { playerOne, playerTwo } = HubworldTestEngine.create(
    {
      council: ["Kryzar the Rat"],
      grid: { 0: { card: "Kryzar the Rat", forged: true } },
    },
    {},
    { phase: "instant" },
  );
  const old = playerOne.board.grid[0]!.id;
  const incoming = playerOne.board.council[0].id;
  playerOne.rush("Kryzar the Rat", 4);
  expect(playerOne.board).toMatchObject({ actions: 3, shards: 1 });
  expect(playerOne.board.grid[0]).toBeNull();
  expect(playerOne.board.grid[4]).toMatchObject({ id: incoming, forged: true, exhausted: false });
  expect(playerTwo.board.score[0]?.id).toBe(old);
});

test("p23 · redirect opens a new approach window and the remaining delve follows the new path", () => {
  const game = HubworldTestEngine.create(
    {
      actionsTaken: 1,
      grid: { 4: { card: "Kryzar the Rat", forged: true } },
      council: ["Cooling Off"],
    },
    { grid: { 1: { card: "Barbican Gate" } } },
  );
  const { playerOne, playerTwo } = game;
  playerOne.delve("archives");
  playerTwo.pass();
  playerOne.use("Kryzar the Rat").chooseCard("Cooling Off").chooseSlot(1);
  expect(playerOne.board.archives[0]?.definition?.name).toBe("Cooling Off");
  expect(playerOne.board.grid[4]?.exhausted).toBe(true);
  expect(playerTwo.view).toMatchObject({
    phase: "instant",
    actor: 1,
    delve: { district: "council", row: 0 },
  });
  game.passWindow();
  expect(playerOne.view.phase).toBe("encounter");
  playerOne.choose("avoid").choose("continue");
  expect(playerTwo.view.delve).toMatchObject({ district: "council", row: 1 });
});

test("p23 · looking at a Network card during a confrontation reveals it only to the looking player", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1, network: ["Barbican Gate"] },
    {
      grid: { 1: { card: "Improvised Catwalk", forged: true } },
    },
  );
  const { playerOne, playerTwo } = game;
  playerOne.delve("council");
  game.passWindow();
  playerOne.choose("confront");
  playerTwo.choose("trigger");
  expect(playerTwo.view.prompt).toContain("Barbican Gate");
  expect(playerOne.view.prompt).not.toContain("Barbican Gate");
  expect(playerOne.view.engaged?.definition?.name).toBe("Improvised Catwalk");
  expect(playerTwo.view.moves.map((m) => m.id)).toEqual(["effect:done"]);
  playerTwo.choose("effect:done");
  expect(playerTwo.board.shards).toBe(5); // Gate's discover ability did not trigger.
  expect(playerOne.board.networkCount).toBe(1);
  expect(playerOne.view.phase).toBe("barrier");
});

test("pp17–18 · an attempted forge or moment with insufficient shards leaves the card and resources in place", () => {
  const game = HubworldTestEngine.create(
    { shards: 0, council: ["Cooling Off"], grid: { 0: { card: "Barbican Gate" } } },
    {},
    { phase: "instant" },
  );
  const p = game.playerOne;
  expect(() => p.forge("Barbican Gate")).toThrow();
  expect(p.board.grid[0]?.forged).toBe(false);
  game.passWindow();
  expect(() => p.use("Cooling Off")).toThrow();
  expect(p.board.council[0]?.definition?.name).toBe("Cooling Off");
  expect(p.board.actions).toBe(3);
  expect(p.board.shards).toBe(0);
});
