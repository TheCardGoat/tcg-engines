import { expect, test } from "bun:test";
import { HubworldTestEngine } from "../../testing/test-engine";
import { approach, engage, passReactions } from "../../testing/registered";
const face = (card: string) => ({ card, forged: true });

test("pp20–22 · Goodman pays with an Archives card. Frost, Buyout and Unwavering Loyalty modify only this engagement", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1, council: ["PRC-132"], grid: { 8: face("PRC-015") } },
    {
      grid: { 0: { card: "PRC-046" }, 1: face("PRC-009") },
      archives: ["PRC-033"],
      council: ["PRC-155"],
    },
  );
  const p = game.playerOne;
  const q = game.playerTwo;
  p.delve("archives");
  game.passWindow();
  p.choose("discover");
  expect(p.view.engaged?.scrapCost).toBe(5);
  q.use("PRC-009").chooseCard("PRC-033").use("PRC-155");
  expect(q.board.scrap.map((c) => c.definition?.id)).toEqual(["PRC-033", "PRC-155"]);
  expect(q.board.grid[1]?.exhausted).toBe(true);
  expect(p.view.engaged?.scrapCost).toBe(11);
  q.pass();
  p.use("PRC-015").use("PRC-132");
  expect(p.view.engaged?.scrapCost).toBe(7);
  expect(p.board.grid[8]?.exhausted).toBe(true);
  passReactions(game);
  expect(() => p.choose("take")).toThrow();
  p.choose("leave");
  expect(q.board.grid[0]?.scrapCost).toBe(5);
  expect(p.view.players[1].grid[0]?.scrapCost).toBeUndefined();
});

test("pp20–22 · Goodman can protect a district agent, but the grid-only responses cannot", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1, council: ["PRC-132"], grid: { 1: face("PRC-015") } },
    {
      heat: 1,
      network: ["PRC-015"],
      grid: { 0: face("PRC-009") },
      archives: ["PRC-033"],
      council: ["PRC-155"],
    },
  );
  const p = game.playerOne,
    q = game.playerTwo;
  approach(game);
  game.passWindow();
  p.choose("skipHeat");
  expect(() => q.use("PRC-155")).toThrow();
  q.use("PRC-009").chooseCard("PRC-033").pass();
  expect(() => p.use("PRC-015")).toThrow();
  expect(() => p.use("PRC-132")).toThrow();
  passReactions(game);
  expect(p.view.engaged?.scrapCost).toBe(5);
  p.choose("take");
  expect(p.board.score).toHaveLength(1);
});

test("p22 · All According to Plan archives from the bottom before the discover ability", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1, network: ["PRC-033", "PRC-034", "PRC-046"] },
    { grid: { 0: { card: "PRC-056" } }, council: ["PRC-123"] },
  );
  const p = game.playerOne;
  p.delve("archives");
  game.passWindow();
  p.choose("discover");
  game.playerTwo.use("PRC-123");
  expect(p.board.archives.map((c) => c.definition?.id)).toEqual(["PRC-046", "PRC-034"]);
  passReactions(game);
  expect(game.playerTwo.view.phase).toBe("engage");
  game.playerTwo.triggerUnopposed();
  expect(game.playerTwo.board.shards).toBe(6);
});

test("p22 · Scanner, Inspector, Increased Security and Detour Field combine before barrier payment, with a separate Archives-path cipher", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1, shards: 10, grid: { 8: face("PRC-092"), 6: { card: "PRC-046" } } },
    {
      grid: { 0: face("PRC-035"), 1: { ...face("PRC-093"), tokens: 1 } },
      network: ["PRC-033"],
      council: ["PRC-133"],
    },
  );
  const p = game.playerOne,
    q = game.playerTwo;
  p.delve("archives");
  game.passWindow();
  p.choose("confront");
  q.use("PRC-093").use("PRC-133");
  expect(q.board.grid[1]).toMatchObject({ tokens: 0, exhausted: true });
  expect(p.view.engaged?.barrierCost).toBe(5);
  q.pass();
  p.use("PRC-092");
  expect(p.view.engaged?.barrierCost).toBe(3);
  passReactions(game);
  q.triggerUnopposed();
  expect(p.view.engaged?.barrierCost).toBe(6);
  expect(q.board.archives).toHaveLength(1);
  p.choose("payBarrier").choose("take");
  expect(p.view.moves.map((m) => m.slot)).toEqual([6]);
  p.chooseSlot(6);
  expect(p.board.shards).toBe(1);
  expect(p.board.grid[6]?.exhausted).toBe(true);
});

test("p20 and FAQ · Disagreeable Inspector cannot lower a source’s absent barrier", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1, council: ["PRC-124"], grid: { 8: face("PRC-092") } },
    { grid: { 0: face("PRC-103") } },
  );
  const p = game.playerOne;
  p.delve("archives");
  game.passWindow();
  p.choose("confront");
  game.playerTwo.pass();
  expect(() => p.use("PRC-092")).toThrow();
  expect(p.board.grid[8]?.exhausted).toBe(false);
  passReactions(game);
  expect(p.view.phase).toBe("scrap");
});

test("pp19–20 · Eyes in the Sky offers payment to the defender. Avoidance bypasses both the trigger and the barrier", () => {
  for (const pay of [true, false]) {
    const game = HubworldTestEngine.create(
      { actionsTaken: 1, council: ["PRC-124", "PRC-132"] },
      { grid: { 0: face("PRC-056") }, shards: 3 },
    );
    const p = game.playerOne,
      q = game.playerTwo;
    p.delve("archives");
    game.passWindow();
    p.choose("confront");
    q.pass();
    p.use("PRC-124");
    expect(p.view.moves).toHaveLength(0);
    q.choose(pay ? "effect:pay" : "effect:decline");
    expect(q.board.shards).toBe(pay ? 0 : 3);
    if (!pay) expect(() => p.use("PRC-132")).toThrow();
    passReactions(game);
    expect(p.view.phase).toBe(pay ? "engage" : "passSlot");
    expect(p.view.actor).toBe(pay ? 1 : 0);
    expect(Boolean(p.view.engaged)).toBe(pay);
  }
});

test("p22 · Honeycomb Hooligans cancels a confrontation before its archive requirement. A second cancel is unavailable", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1, council: ["PRC-156"], grid: { 0: face("PRC-115") } },
    { grid: { 0: face("PRC-035") }, network: ["PRC-033"] },
  );
  engage(game);
  game.playerTwo.choose("trigger").pass();
  game.playerOne.use("PRC-115");
  expect(() => game.playerOne.use("PRC-156")).toThrow();
  passReactions(game);
  expect(game.playerTwo.board.networkCount).toBe(1);
  expect(game.playerTwo.board.archives).toHaveLength(0);
  expect(game.playerOne.view.engaged?.barrierCost).toBe(0);
  expect(game.playerOne.board.grid[0]?.exhausted).toBe(true);
  expect(game.playerOne.view.phase).toBe("barrier");
});

test("p22 · Dodge cancels discovery without paying its requirement or offering a repeat", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1, council: ["PRC-156"], grid: { 0: face("PRC-115") } },
    {
      council: ["PRC-127"],
      network: ["PRC-033"],
      grid: { 0: { card: "PRC-039" } },
    },
  );
  engage(game, false);
  game.playerTwo.choose("trigger").pass();
  expect(() => game.playerOne.use("PRC-115")).toThrow();
  game.playerOne.use("PRC-156");
  game.passWindow();
  expect(game.playerOne.view.phase).toBe("scrap");
  expect(game.playerTwo.board.networkCount).toBe(1);
  expect(game.playerTwo.board.shards).toBe(5);
  expect(game.playerOne.board.scrap[0].definition?.id).toBe("PRC-156");
});

test("p22 · a repeat can be canceled. The moment’s own cost stays paid but a second requirement is never taken", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1, council: ["PRC-156"] },
    { network: ["PRC-033", "PRC-034"], grid: { 0: { card: "PRC-039" } }, council: ["PRC-127"] },
  );
  engage(game, false);
  const p = game.playerOne,
    q = game.playerTwo;
  q.choose("trigger");
  game.passWindow();
  expect(q.board.archives).toHaveLength(1);
  expect(q.board.shards).toBe(8);
  q.use("PRC-127");
  expect(q.board.shards).toBe(7);
  expect(p.view.setAside.map((c) => c.definition?.id)).toContain("PRC-127");
  q.pass();
  p.use("PRC-156");
  passReactions(game);
  expect(q.board.shards).toBe(7);
  expect(q.board.archives).toHaveLength(1);
  expect(q.board.scrap.map((c) => c.definition?.id)).toEqual(["PRC-127"]);
  expect(p.view.setAside).toHaveLength(0);
  expect(p.view.phase).toBe("scrap");
});

test("p22 · Double Trouble must leave a Council card with which to pay Emperor Drejj’s repeated requirement", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1, grid: { 3: face("PRC-046") } },
    { grid: { 0: { card: "PRC-064" } }, council: ["PRC-127", "PRC-033"] },
  );
  engage(game, false);
  const q = game.playerTwo;
  q.triggerUnopposed().chooseCard("PRC-033").chooseSlot(3).chooseSlot(4);
  expect(() => q.use("PRC-127")).toThrow();
  expect(q.board.council[0].definition?.id).toBe("PRC-127");
  expect(q.board.shards).toBe(5);
});

test("Rule Hub · Drejj shifts, Scavenger readies, Double Trouble repeats the paid shift and Rix recovers the moment", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1, grid: { 3: { ...face("PRC-106"), exhausted: true } }, council: [] },
    {
      grid: { 0: { card: "PRC-064" }, 7: face("PRC-028") },
      council: ["PRC-127", "PRC-033", "PRC-034"],
      network: [],
    },
  );
  engage(game, false);
  const p = game.playerOne,
    q = game.playerTwo;
  q.triggerUnopposed().chooseCard("PRC-033").chooseSlot(3).chooseSlot(4);
  expect(q.view.prompt).toContain("shifting");
  q.pass();
  p.use("PRC-106");
  expect(p.board.grid[4]?.exhausted).toBe(false);
  game.passWindow();
  expect(q.view.prompt).toContain("resolved discovery");
  q.use("PRC-127");
  game.passWindow();
  q.chooseCard("PRC-034").chooseSlot(4).chooseSlot(5);
  expect(q.board.archives.map((c) => c.definition?.id)).toEqual(["PRC-033", "PRC-034"]);
  expect(p.board.grid[5]?.definition?.id).toBe("PRC-106");
  expect(q.view.prompt).toContain("played moment");
  q.use("PRC-028");
  expect(q.board.networkCount).toBe(1);
  expect(q.board.scrap).toHaveLength(0);
  passReactions(game);
  expect(p.view.phase).toBe("scrap");
  expect(p.view.actor).toBe(0);
});

test("p22 · Vulu-Malu can repeat discovery once and has a separate private search when discovered itself", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1, council: [] },
    { grid: { 0: { card: "PRC-056" }, 2: face("PRC-014") }, council: [] },
  );
  engage(game, false);
  const q = game.playerTwo;
  q.choose("trigger");
  expect(q.board.shards).toBe(6);
  q.use("PRC-014");
  expect(q.board.shards).toBe(7);
  expect(q.board.grid[2]?.exhausted).toBe(true);
  expect(() => q.use("PRC-014")).toThrow();
  passReactions(game);
  const found = HubworldTestEngine.create(
    { actionsTaken: 1 },
    { network: ["PRC-033"], council: [], grid: { 0: { card: "PRC-014" } } },
  );
  engage(found, false);
  found.playerTwo.triggerUnopposed();
  expect(found.playerOne.view.search).toBeUndefined();
  found.playerTwo.choose(found.playerTwo.view.moves[0].id);
  expect(found.playerTwo.board.council[0].definition?.id).toBe("PRC-033");
});

test("p22 · resolving a confront ability through discovery opens its own cancel window", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1, council: ["PRC-156"], grid: { 5: face("PRC-115") }, shards: 5 },
    { grid: { 0: { card: "PRC-071" } }, council: ["PRC-127"], shards: 2 },
  );
  engage(game, false);
  const p = game.playerOne,
    q = game.playerTwo;
  q.choose("trigger").pass();
  expect(() => p.use("PRC-115")).toThrow();
  p.pass();
  expect(q.view.prompt).toContain("confront ability");
  q.pass();
  p.use("PRC-115");
  game.passWindow();
  expect(p.board.heat).toBe(0);
  // The discover ability resolved. A fresh copy can still try to confront.
  q.use("PRC-127");
  passReactions(game);
  expect(p.board.heat).toBe(1);
  expect(q.board.shards).toBe(1);
  expect(p.view.phase).toBe("scrap");
});

test("pp19–22 · the outer defender retains priority for reactions during a nested discovery", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1, council: ["PRC-046"] },
    { grid: { 0: face("PRC-043") }, council: ["PRC-009"], shards: 5 },
  );
  engage(game);
  game.playerTwo.choose("trigger");
  game.passWindow();
  expect(game.playerOne.view.phase).toBe("reaction");
  expect(game.playerOne.view.actor).toBe(1);
  passReactions(game);
  expect(game.playerTwo.view.engaged?.definition?.id).toBe("PRC-046");
  game.playerTwo.choose("leave");
  passReactions(game);
  expect(game.playerOne.view.phase).toBe("barrier");
});
