import { expect, test } from "bun:test";
import { HubworldTestEngine } from "../../testing/test-engine";
import { engage, passReactions } from "../../testing/registered";
const instant = { phase: "instant" } as const;
const gate = { card: "PRC-033", forged: true };
const hidden = { card: "PRC-046" };
const face = (card: string) => ({ card, forged: true });

test("pp19–22 · the glossary’s SRS redirect invalidates Marwa’s previous opportunity to steal", () => {
  for (const redirect of [true, false]) {
    const game = HubworldTestEngine.create(
      { seeker: "PRC-007", actionsTaken: 1, shards: 3, council: [] },
      { shards: 5, grid: { 0: face("PRC-040") }, council: [] },
    );
    const p = game.playerOne;
    engage(game);
    p.choose("payBarrier").choose("leave");
    expect(p.view.actor).toBe(1);
    if (redirect) {
      game.playerTwo.use("PRC-040");
      expect(game.playerTwo.view.moves.map((m) => m.slot)).toEqual([1, 3]);
      game.playerTwo.chooseSlot(1);
      expect(p.view.delve?.district).toBe("council");
    }
    game.playerTwo.pass();
    if (redirect) expect(() => p.use("PRC-007")).toThrow();
    else p.use("PRC-007");
    expect(p.board.shards).toBe(redirect ? 2 : 3);
    expect(game.playerTwo.board.shards).toBe(redirect ? 5 : 4);
    passReactions(game);
    expect(p.view.phase).toBe(redirect ? "instant" : "passSlot");
    expect(p.view.actor).toBe(redirect ? 1 : 0);
  }
});

test("p22 · SRS requires three cards of the same type, shows only that group, and leaves them in Council", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1, council: ["PRC-033", "PRC-034", "PRC-046", "PRC-143"] },
    { grid: { 0: { card: "PRC-040" } } },
  );
  engage(game, false);
  const p = game.playerOne;
  p.choose("take");
  expect(() => p.chooseCard("PRC-143")).toThrow();
  p.chooseCard("PRC-033").chooseCard("PRC-034");
  expect(() => p.choose("effect:pay")).toThrow();
  p.chooseCard("PRC-046").choose("effect:pay");
  expect(p.board.council).toHaveLength(4);
  expect(game.playerTwo.view.players[0].knownDistricts?.council?.map((c) => c.id)).toEqual([
    "PRC-033",
    "PRC-034",
    "PRC-046",
  ]);
  expect(game.playerTwo.view.players[0].council.every((c) => !c.definition)).toBe(true);
});

test("p19 · Proper Procedures may redirect even at an empty slot, and only the payer loses shards", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1, shards: 2, council: ["PRC-129"] },
    { council: [] },
  );
  const p = game.playerOne;
  p.delve("council");
  game.passWindow();
  expect(p.view.phase).toBe("reaction");
  game.playerTwo.pass();
  p.use("PRC-129");
  passReactions(game);
  expect(p.board.shards).toBe(0);
  expect(p.view.delve).toMatchObject({ row: 0, district: "council" });
  expect(p.view.phase).toBe("instant");
  expect(p.view.actor).toBe(1);
  game.passWindow();
  expect(p.view.phase).toBe("passSlot");
});

test("p19 · Confiscation Code requires a passed card and an Archives payment. The removed card cannot trigger a second confiscation", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1, council: ["PRC-131", "PRC-131"], archives: ["PRC-033", "PRC-034"] },
    { grid: { 0: hidden } },
  );
  const p = game.playerOne;
  p.delve("archives");
  game.passWindow();
  p.choose("avoid");
  game.playerTwo.pass();
  p.use(p.board.council[0]).chooseCard("PRC-033");
  expect(p.board.scrap.map((c) => c.definition?.id)).toEqual(["PRC-033", "PRC-131"]);
  expect(game.playerTwo.board.grid[0]).toBeNull();
  expect(p.view.players[1].archives[0].definition).toBeNull();
  expect(() => p.use("PRC-131")).toThrow();
});

test("p19 · Forced Liquidation uses current forged barriers before the approach instant window", () => {
  const game = HubworldTestEngine.create(
    {
      actionsTaken: 1,
      council: ["PRC-142"],
      grid: { 0: face("PRC-023"), 1: face("PRC-017"), 2: gate },
    },
    { grid: { 0: gate } },
  );
  const p = game.playerOne;
  p.delve("archives");
  expect(p.view.phase).toBe("reaction");
  game.playerTwo.pass();
  p.use("PRC-142").chooseSlot(0).chooseSlot(1);
  expect(() => p.choose("effect:pay")).toThrow();
  p.chooseSlot(2).choose("effect:pay");
  expect(p.board.grid.filter((c) => c?.exhausted)).toHaveLength(3);
  expect(game.playerTwo.board.grid[0]).toBeNull();
  passReactions(game);
  expect(p.view.phase).toBe("instant");
  expect(p.view.actor).toBe(1);
  game.passWindow();
  passReactions(game);
  expect(p.view.phase).toBe("passSlot");
});

test("p22 · Vreenax raises opposing grid costs without changing private Council costs", () => {
  const game = HubworldTestEngine.create(
    { grid: { 0: hidden }, shards: 1, council: ["PRC-146"] },
    { grid: { 0: face("PRC-010") } },
    instant,
  );
  const p = game.playerOne;
  expect(p.board.grid[0]?.shardCost).toBe(2);
  expect(game.playerTwo.view.players[0].grid[0]?.shardCost).toBeUndefined();
  expect(() => p.forge("PRC-046")).toThrow();
  p.use("PRC-146").chooseSlot(0).chooseSlot(1);
  expect(p.board.shards).toBe(0);
});

for (const [card, threshold] of [
  ["PRC-010", 2],
  ["PRC-087", 3],
] as const) {
  test(
    "p22 · " + card + " cipher totals shard values and scraps the selected cards before charging",
    () => {
      const game = HubworldTestEngine.create(
        { actionsTaken: 1, council: ["PRC-046", "PRC-050", "PRC-146"] },
        { grid: { 0: { card } } },
      );
      engage(game, false);
      const p = game.playerOne;
      p.choose("take").chooseCard("PRC-046").chooseCard("PRC-050");
      if (threshold === 3) {
        expect(() => p.choose("effect:pay")).toThrow();
        p.chooseCard("PRC-146");
      }
      expect(p.board.shards).toBe(5);
      expect(p.board.scrap).toHaveLength(0);
      p.choose("effect:pay");
      expect(p.board.scrap).toHaveLength(threshold);
      expect(p.board.shards).toBe(card === "PRC-010" ? 4 : 2);
    },
  );
}

test("pp18,22 · the Prime Assembly inspects privately and can draw, keep or stage its top card without revealing a moment", () => {
  for (const branch of ["draw", "return", "stage"]) {
    const game = HubworldTestEngine.create(
      { network: ["PRC-033"], council: [], grid: { 8: face("PRC-087") } },
      {},
      instant,
    );
    const p = game.playerOne;
    p.use("PRC-087");
    expect(p.view.prompt).toContain("Barbican Gate");
    expect(JSON.stringify(game.playerTwo.view)).not.toContain("Barbican Gate");
    p.choose("effect:" + branch);
    if (branch === "stage") p.chooseSlot(3);
    expect(p.board.networkCount).toBe(Number(branch === "return"));
    expect(p.board.council).toHaveLength(Number(branch === "draw"));
    expect(Boolean(p.board.grid[3])).toBe(branch === "stage");
    expect(p.board.grid[8]?.exhausted).toBe(true);
  }
  const game = HubworldTestEngine.create(
    { network: ["PRC-143"], grid: { 8: face("PRC-087") } },
    {},
    instant,
  );
  game.playerOne.use("PRC-087");
  expect(() => game.playerOne.choose("effect:stage")).toThrow();
});

test("p22 · Cargo Assessor looks privately before adding the card to the other player’s Council", () => {
  const game = HubworldTestEngine.create(
    { network: [], grid: { 8: { card: "PRC-100" } } },
    { council: [], network: ["PRC-033"] },
    instant,
  );
  const p = game.playerOne;
  p.forge("PRC-100").use("PRC-100");
  expect(() => p.choose("effect:player:0")).toThrow();
  p.choose("effect:player:1");
  expect(p.view.prompt).toContain("Barbican Gate");
  expect(JSON.stringify(game.playerTwo.view)).not.toContain("Barbican Gate");
  p.choose("effect:draw");
  expect(game.playerTwo.board.council[0].definition?.id).toBe("PRC-033");
  expect(p.view.players[1].council[0].definition).toBeNull();
});

test("p22 · Compliance Officer reveals the selected pile only to its controller after the Council owner divides it", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1, council: ["PRC-033", "PRC-034", "PRC-046"] },
    { grid: { 0: face("PRC-041") }, council: [] },
  );
  engage(game);
  const p = game.playerOne;
  const q = game.playerTwo;
  q.triggerUnopposed();
  expect(() => p.choose("effect:divide")).toThrow();
  p.chooseCard("PRC-033").chooseCard("PRC-034").choose("effect:divide");
  expect(q.view.moves.map((m) => m.label)).toEqual(["First pile · 2", "Second pile · 1"]);
  expect(JSON.stringify(q.view)).not.toContain("Barbican Gate");
  q.choose("effect:one");
  expect(q.view.moves).toHaveLength(2);
  expect(q.view.moves[0].label).toContain("Barbican Gate");
  expect(JSON.stringify(q.view)).not.toContain("Transit Station");
  expect(p.view.moves).toHaveLength(0);
  q.choose("effect:archive:0");
  expect(p.board.archives[0].definition?.id).toBe("PRC-033");
  expect(p.board.council).toHaveLength(2);
  expect(q.view.players[0].archives[0].definition).toBeNull();
  expect(q.view.phase).toBe("barrier");
});
