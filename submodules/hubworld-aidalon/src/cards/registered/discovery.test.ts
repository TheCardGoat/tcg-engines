import { expect, test } from "bun:test";
import { HubworldTestEngine } from "../../testing/test-engine";
import { approach, engage, passReactions } from "../../testing/registered";
const face = (card: string) => ({ card, forged: true });

test("p21 · Recruiter Nilero, Guild Liaison and Infiltrate add five Council discoveries to zero heat before the first card is selected", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1, council: ["PRC-148"], grid: { 0: face("PRC-025"), 1: face("PRC-105") } },
    { heat: 0, council: Array<string>(6).fill("PRC-046") },
  );
  approach(game, "council");
  game.passWindow();
  const p = game.playerOne;
  p.choose("skipHeat");
  expect(p.view.engaged).toBeNull();
  game.playerTwo.pass();
  p.use("PRC-025").use("PRC-105").use("PRC-148");
  expect(p.view.engaged).toBeNull();
  passReactions(game);
  for (let n = 1; n <= 5; n++) {
    expect(p.view.setAside).toHaveLength(n);
    expect(p.view.engaged?.definition?.id).toBe("PRC-046");
    p.choose("leave");
    passReactions(game);
  }
  expect(p.view.delve).toBeNull();
  expect(p.view.setAside).toHaveLength(0);
  expect(game.playerTwo.board.council).toHaveLength(6);
  expect(p.view.players[1].knownDistricts?.council).toHaveLength(5);
  expect(p.board.grid[0]?.exhausted).toBe(true);
  expect(p.board.grid[1]?.exhausted).toBe(true);
});

test("p22 · Nilero on discovery can give the other player two draws", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1, network: ["PRC-033", "PRC-034"], council: [] },
    { grid: { 0: { card: "PRC-025" } } },
  );
  engage(game, false);
  game.playerTwo.triggerUnopposed().choose("effect:player:0");
  expect(game.playerOne.board.council.map((c) => c.definition?.id)).toEqual(["PRC-033", "PRC-034"]);
});

test("p21 · Oculon Observer draws and discovers one Archives card at zero heat", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1, network: ["PRC-034"], council: [], grid: { 8: face("PRC-081") } },
    { archives: ["PRC-046"] },
  );
  approach(game, "archives");
  game.passWindow();
  const p = game.playerOne;
  p.choose("skipHeat");
  game.playerTwo.pass();
  p.use("PRC-081");
  passReactions(game);
  expect(p.board.council[0].definition?.id).toBe("PRC-034");
  expect(p.view.engaged?.definition?.id).toBe("PRC-046");
  expect(p.board.grid[8]?.exhausted).toBe(true);
});

test("p21 · Bubblemap Kiosk discovers bottom first and returns untouched cards in their original order", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1, grid: { 8: face("PRC-091") } },
    { heat: 2, network: ["PRC-046", "PRC-072", "PRC-103"], council: [] },
  );
  approach(game);
  game.passWindow();
  const p = game.playerOne;
  p.choose("skipHeat");
  game.playerTwo.pass();
  p.use("PRC-091");
  passReactions(game);
  expect(p.view.engaged?.definition?.id).toBe("PRC-103");
  p.choose("leave");
  passReactions(game);
  expect(p.view.engaged?.definition?.id).toBe("PRC-072");
  p.choose("leave");
  passReactions(game);
  expect(game.playerTwo.board.networkCount).toBe(3);
  expect(p.view.players[1].knownNetwork).toEqual([]);
  game.passWindow();
  game.playerTwo.draw();
  expect(game.playerTwo.board.council[0].definition?.id).toBe("PRC-046");
  game.passWindow();
  p.gainShard();
  game.passWindow();
  game.playerTwo.draw();
  expect(game.playerTwo.board.council[1].definition?.id).toBe("PRC-072");
});

test("pp21–22 · Mazed archives a discovered moment once, draws and continues without returning the moment", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1, network: ["PRC-033"], council: ["PRC-161", "PRC-161"] },
    { heat: 2, network: ["PRC-143", "PRC-046"] },
  );
  approach(game);
  game.passWindow();
  const p = game.playerOne;
  p.choose("skipHeat");
  game.playerTwo.pass();
  p.use(p.board.council[0]);
  // The pending reaction still exists, but its card has left the discovery.
  expect(p.view.engaged).toBeNull();
  expect(p.view.windowContext?.text ?? "").not.toContain(
    game.playerTwo.board.archives[0].definition!.name,
  );
  expect(p.view.players[1].archives[0].definition).toBeNull();
  expect(() => p.use("PRC-161")).toThrow();
  passReactions(game);
  expect(game.playerTwo.board.archives[0].definition?.id).toBe("PRC-143");
  expect(p.board.council[1].definition?.id).toBe("PRC-033");
  expect(p.view.engaged?.definition?.id).toBe("PRC-046");
  p.choose("leave");
  passReactions(game);
  expect(game.playerTwo.board.networkCount).toBe(1);
});

test("pp20–22 · Vulgrine Prowlers can stage itself forged from a district and never from the grid", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1 },
    { network: ["PRC-036"], heat: 1, shards: 1 },
  );
  approach(game);
  game.passWindow();
  game.playerOne.choose("skipHeat");
  passReactions(game);
  game.playerTwo.triggerUnopposed().chooseSlot(2);
  passReactions(game);
  expect(game.playerTwo.board.shards).toBe(0);
  expect(game.playerTwo.board.grid[2]).toMatchObject({
    forged: true,
    definition: { id: "PRC-036" },
  });
  expect(game.playerTwo.board.networkCount).toBe(0);
  expect(game.playerOne.view.setAside).toHaveLength(0);
  expect(game.playerOne.view.delve).toBeNull();
  const inGrid = HubworldTestEngine.create(
    { actionsTaken: 1 },
    { grid: { 0: { card: "PRC-036" } } },
  );
  engage(inGrid, false);
  expect(inGrid.playerOne.view.phase).toBe("scrap");
});

test("pp20–22 · The Rookery stages forged without paying in the central slot and opens the usual forge reaction", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1 },
    { shards: 0, council: ["PRC-044"], grid: { 4: face("PRC-054") } },
  );
  const p = game.playerOne;
  p.delve("council");
  game.passWindow();
  passReactions(game);
  p.choose("continue");
  game.passWindow();
  p.choose("confront");
  passReactions(game);
  const q = game.playerTwo;
  q.triggerUnopposed().chooseCard("PRC-044").chooseSlot(8);
  expect(q.board.grid[8]?.forged).toBe(true);
  expect(q.board.shards).toBe(0);
  game.passWindow();
  q.use("PRC-044");
  expect(q.board.grid[8]?.tokens).toBe(2);
  passReactions(game);
  expect(p.view.phase).toBe("barrier");
});

test("p22 · The Rookery searches privately when discovered in the grid", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1 },
    { council: [], network: ["PRC-033", "PRC-034"], grid: { 0: { card: "PRC-054" } } },
  );
  engage(game, false);
  const p = game.playerTwo;
  p.triggerUnopposed();
  expect(p.view.search?.map((c) => c.id)).toEqual(["PRC-033", "PRC-034"]);
  expect(game.playerOne.view.search).toBeUndefined();
  p.choose(p.view.moves[1].id);
  expect(p.board.council[0].definition?.id).toBe("PRC-034");
  expect(game.playerOne.view.players[1].council[0].definition).toBeNull();
  expect(p.view.search).toBeUndefined();
});

test("p22 · Assigning a Specialist reveals only the found agent. A failed search still shuffles", () => {
  for (const found of [true, false]) {
    const game = HubworldTestEngine.create(
      {
        actionsTaken: 1,
        council: ["PRC-121"],
        network: ["PRC-033", found ? "PRC-017" : "PRC-034"],
      },
      { council: [], heat: 0 },
    );
    approach(game);
    game.passWindow();
    const p = game.playerOne;
    p.choose("skipHeat");
    game.playerTwo.pass();
    p.use("PRC-121");
    expect(p.view.search).toHaveLength(2);
    expect(game.playerTwo.view.search).toBeUndefined();
    expect(p.view.moves).toHaveLength(1);
    if (found) {
      expect(p.view.moves[0].label).toBe("Prime Treasurer Geel");
      expect(() => p.choose("effect:shuffle")).toThrow();
      p.choose(p.view.moves[0].id);
      expect(game.playerTwo.view.players[0].knownDistricts?.council?.[0].id).toBe("PRC-017");
    } else p.choose("effect:shuffle");
    expect(p.board.networkCount).toBe(found ? 1 : 2);
    expect(p.board.scrap[0].definition?.id).toBe("PRC-121");
  }
});

test("p22 · Upwardly Mobile shows the matching source before staging it facedown", () => {
  const game = HubworldTestEngine.create({ council: ["PRC-141"], network: ["PRC-033", "PRC-103"] });
  const p = game.playerOne;
  p.use("PRC-141");
  expect(p.view.moves).toHaveLength(1);
  p.choose(p.view.moves[0].id);
  expect(game.playerTwo.view.log.at(-1)).toContain("Lost Byway");
  p.chooseSlot(6);
  expect(p.board.grid[6]?.definition?.id).toBe("PRC-103");
  expect(game.playerTwo.view.players[0].grid[6]?.definition).toBeNull();
  expect(p.board.networkCount).toBe(1);
  expect(p.board.actions).toBe(2);
});

test("pp20–21 · The Twilight Lounge temporarily reverses the engaging player and then restores the outer encounter", () => {
  for (const forged of [true, false]) {
    const game = HubworldTestEngine.create(
      { actionsTaken: 1, council: ["PRC-046", "PRC-046"] },
      { grid: { 0: { card: "PRC-043", forged } } },
    );
    engage(game, forged);
    const p = game.playerTwo;
    p.triggerUnopposed();
    passReactions(game);
    for (let n = 0; n < (forged ? 1 : 2); n++) {
      expect(p.view.engaged?.definition?.id).toBe("PRC-046");
      expect(p.view.delve).toBeNull();
      expect(p.view.actor).toBe(1);
      expect(p.view.setAside).toHaveLength(n + 1);
      p.choose("leave");
      passReactions(game);
    }
    expect(p.view.setAside).toHaveLength(0);
    expect(game.playerOne.board.council).toHaveLength(2);
    expect(p.view.engaged?.definition?.id).toBe("PRC-043");
    expect(p.view.actor).toBe(0);
    expect(p.view.phase).toBe(forged ? "barrier" : "scrap");
  }
});

test("p21 · Thorough Investigation cannot turn a nested discovery into a second completed breach", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1, council: ["PRC-126", "PRC-164"] },
    { heat: 0, council: ["PRC-046"] },
  );
  const p = game.playerOne;
  approach(game, "archives");
  game.passWindow();
  p.choose("skipHeat");
  game.playerTwo.pass();
  p.use("PRC-126");
  passReactions(game);
  expect(p.view.engaged?.definition?.id).toBe("PRC-046");
  expect(p.view.setAside.map((c) => c.definition?.id)).toEqual(["PRC-126", "PRC-046"]);
  p.choose("leave");
  expect(p.view.phase).toBe("reaction");
  expect(() => p.use("PRC-164")).toThrow();
  expect(p.board.scrap.map((c) => c.definition?.id)).toEqual(["PRC-126"]);
  passReactions(game);
  expect(game.playerTwo.board.council).toHaveLength(1);
  expect(p.view.delve).toBeNull();
});
