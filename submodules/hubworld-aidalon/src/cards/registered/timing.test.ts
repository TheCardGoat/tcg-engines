import { expect, test } from "bun:test";
import { HubworldTestEngine } from "../../testing/test-engine";
import { approach, engage, passReactions } from "../../testing/registered";
const instant = { phase: "instant" } as const;
const gate = { card: "PRC-033", forged: true };
const hidden = { card: "PRC-046" };
const face = (card: string) => ({ card, forged: true });

test("pp18–19 · Nosmara pays from Archives, can redirect only sideways, and gives the defender priority at the new slot", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1 },
    { grid: { 3: face("PRC-012") }, archives: ["PRC-033"] },
  );
  game.playerOne.delve("council");
  passReactions(game);
  const p = game.playerTwo;
  p.use("PRC-012").chooseCard("PRC-033");
  expect(p.board.scrap[0].definition?.id).toBe("PRC-033");
  expect(p.view.moves.map((m) => [m.slot, m.targetSeat])).toEqual([
    [0, 1],
    [2, 1],
  ]);
  expect(() => p.chooseSlot(4)).toThrow();
  p.chooseSlot(2);
  expect(p.view.delve).toMatchObject({ district: "network", row: 0 });
  expect(p.view.actor).toBe(1);
  expect(p.board.grid[3]?.exhausted).toBe(true);
});

test("pp18–19 · Hox reroutes the delve after forging, and Containment Funnel checks the new position and the adjacent card", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1 },
    { grid: { 3: face("PRC-084"), 4: { card: "PRC-042" } } },
  );
  game.playerOne.delve("archives");
  passReactions(game);
  const p = game.playerTwo;
  expect(() => p.use("PRC-084")).toThrow();
  p.forge("PRC-042").use("PRC-042");
  passReactions(game);
  expect(p.view.delve).toMatchObject({ district: "council", row: 1 });
  p.use("PRC-084");
  expect(p.view.delve).toMatchObject({ district: "archives", row: 1 });
  expect(p.board.grid[3]?.exhausted).toBe(true);
  game.passWindow();
  expect(game.playerOne.view.phase).toBe("encounter");
});

test("pp20–22 · the Funnel cipher is paid before shards and is private", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1, council: ["PRC-033"] },
    { grid: { 0: { card: "PRC-084" } } },
  );
  engage(game, false);
  const p = game.playerOne;
  p.choose("take");
  expect(p.board.shards).toBe(5);
  expect(game.playerTwo.view.moves).toHaveLength(0);
  p.chooseCard("PRC-033");
  expect(p.board.shards).toBe(2);
  expect(p.board.archives[0].definition?.id).toBe("PRC-033");
  expect(game.playerTwo.view.players[0].archives[0].definition).toBeNull();
});

test("pp18–20 · Revoker Squad avoids an otherwise unavoidable obstacle after two separate Archives payments", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1, archives: ["PRC-033", "PRC-034"], grid: { 0: face("PRC-085") } },
    { grid: { 0: gate } },
  );
  const p = game.playerOne;
  p.delve("archives");
  passReactions(game);
  game.playerTwo.pass();
  p.use("PRC-085").chooseCard("PRC-033");
  expect(() => p.chooseCard("PRC-033")).toThrow();
  expect(p.board.scrap).toHaveLength(0);
  p.chooseCard("PRC-034");
  passReactions(game);
  expect(p.view.phase).toBe("passSlot");
  expect(p.view.engaged).toBeNull();
  expect(p.board.scrap.map((c) => c.definition?.id)).toEqual(["PRC-033", "PRC-034"]);
  expect(game.playerTwo.board.grid[0]?.forged).toBe(true);
});

test("pp18–19 · Starlight Special charges heat while Crosswalk exhausts the seeker", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1, council: ["PRC-162"], grid: { 0: face("PRC-120") } },
    {},
    instant,
  );
  const p = game.playerOne;
  expect(() => p.use("PRC-120")).toThrow();
  expect(() => p.use("PRC-162")).toThrow();
  game.passWindow();
  approach(game, "archives");
  game.playerTwo.pass();
  p.use("PRC-120").choose("effect:slot:10");
  expect(p.view.delve).toMatchObject({ row: 3, district: "council" });
  expect(p.board.heat).toBe(1);
  expect(p.board.grid[0]?.exhausted).toBe(true);
  game.playerTwo.pass();
  p.use("PRC-162").chooseSlot(7);
  expect(p.board.seeker.exhausted).toBe(true);
  expect(p.view.delve).toMatchObject({ row: 2, district: "council" });
});

test("p22 · Renovator Warlan and Creative Accountant react to an actual departure, not a grid shift", () => {
  const game = HubworldTestEngine.create(
    { heat: 1, grid: { 0: face("PRC-018"), 2: face("PRC-094"), 3: hidden }, council: ["PRC-134"] },
    { network: ["PRC-033", "PRC-034", "PRC-047"] },
  );
  const p = game.playerOne;
  p.shift(3, 4);
  expect(p.view.phase).toBe("instant");
  p.use("PRC-134").chooseSlot(4);
  expect(p.view.phase).toBe("reaction");
  p.use("PRC-018").choose("effect:player:1").use("PRC-094");
  expect(game.playerTwo.board.archives.map((c) => c.definition?.id)).toEqual([
    "PRC-033",
    "PRC-047",
  ]);
  expect(game.playerTwo.board.networkCount).toBe(1);
  expect(p.board.shards).toBe(6);
  expect(p.board.grid[0]?.exhausted).toBe(true);
  expect(p.board.grid[2]?.exhausted).toBe(true);
});

test("p22 · a card that just entered cannot react to the prior occupant leaving", () => {
  const game = HubworldTestEngine.create(
    { grid: { 1: face("PRC-094") }, heat: 1, council: ["PRC-134"] },
    {},
    instant,
  );
  game.playerOne.use("PRC-134").chooseSlot(1);
  expect(game.playerOne.view.phase).toBe("instant");
  expect(game.playerOne.board.shards).toBe(4);
  expect(game.playerOne.board.grid[1]).toBeNull();
});

test("p17 · Pax Observatory resets to three, reacts before the shared draw, and the bonus survives refresh", () => {
  const game = HubworldTestEngine.create(
    { actions: 0, council: [], network: ["PRC-033"], grid: { 0: face("PRC-098") } },
    { actions: 0, council: [] },
    instant,
  );
  game.passWindow();
  const p = game.playerOne;
  expect(p.board.actions).toBe(3);
  expect(p.board.networkCount).toBe(1);
  expect(p.view.round).toBe(1);
  p.use("PRC-098");
  passReactions(game);
  expect(p.board.actions).toBe(4);
  expect(p.board.networkCount).toBe(0);
  expect(p.view.round).toBe(2);
  expect(game.playerTwo.board.actions).toBe(3);
});

test("p22 · Creative Accountant requires Network-path exhaustion and Pax requires a grid scrap", () => {
  for (const card of ["PRC-094", "PRC-098"]) {
    const game = HubworldTestEngine.create(
      { actionsTaken: 1, grid: { 0: gate, 5: hidden } },
      { grid: { 0: { card } } },
    );
    engage(game, false);
    const p = game.playerOne;
    p.choose("take");
    if (card === "PRC-094") {
      expect(() => p.chooseSlot(0)).toThrow();
      p.chooseSlot(5);
      expect(p.board.grid[5]?.exhausted).toBe(true);
    } else {
      p.chooseSlot(0);
      expect(p.board.grid[0]).toBeNull();
      expect(p.board.scrap[0].definition?.id).toBe("PRC-033");
    }
  }
});

test("p22 · Rix Rewind triggers after a moment reaches Scrap, only once per player per round", () => {
  const game = HubworldTestEngine.create(
    {
      grid: { 0: face("PRC-028"), 4: { card: "PRC-028" } },
      network: ["PRC-033", "PRC-034", "PRC-047", "PRC-033"],
      council: ["PRC-128", "PRC-128"],
    },
    {},
    instant,
  );
  const p = game.playerOne;
  p.use(p.board.council[0]);
  expect(p.board.scrap).toHaveLength(1);
  p.use(p.board.grid[0]!);
  expect(p.board.networkCount).toBe(3);
  expect(p.board.scrap).toHaveLength(0);
  passReactions(game);
  p.forge(p.board.grid[4]!);
  expect(p.board.grid[4]?.exhausted).toBe(false);
  p.use("PRC-128");
  expect(p.view.phase).toBe("instant");
  expect(p.board.scrap.map((c) => c.definition?.id)).toEqual(["PRC-128"]);
});

test("p22 · Rix Rewind discovery selects a moment only, independently of the reaction", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1 },
    { scrap: ["PRC-033", "PRC-143"], network: [], grid: { 0: { card: "PRC-028" } } },
  );
  engage(game, false);
  const p = game.playerTwo;
  p.triggerUnopposed();
  expect(() => p.chooseCard("PRC-033")).toThrow();
  p.chooseCard("PRC-143");
  expect(p.board.scrap.map((c) => c.definition?.id)).toEqual(["PRC-033"]);
  expect(p.board.networkCount).toBe(1);
});

test("pp19–20 · Rookery Muscle reacts to retreat at its own barrier, not after being passed", () => {
  for (const retreat of [true, false]) {
    const game = HubworldTestEngine.create(
      { actionsTaken: 1, network: ["PRC-033", "PRC-034", "PRC-047"] },
      { grid: { 0: face("PRC-049") } },
    );
    engage(game);
    const p = game.playerOne;
    if (retreat) {
      p.choose("retreat");
      if (p.view.actor === 0) p.pass();
      game.playerTwo.use("PRC-049");
      expect(p.board.archives.map((c) => c.definition?.id)).toEqual(["PRC-033", "PRC-034"]);
    } else {
      p.choose("payBarrier").choose("leave");
      passReactions(game);
      p.choose("retreat");
      expect(game.playerTwo.view.phase).toBe("instant");
      expect(p.board.networkCount).toBe(3);
    }
  }
});

test("pp21–22 · Inkoid Redactors charges distinct bottom cards in addition to the three required by the Exchange", () => {
  for (const count of [3, 4, 5]) {
    const network = ["PRC-033", "PRC-034", "PRC-046", "PRC-047", "PRC-056"].slice(0, count);
    const game = HubworldTestEngine.create(
      { actionsTaken: 1, network, shards: 2 },
      { heat: 1, archives: ["PRC-053"], grid: { 1: face("PRC-079"), 2: face("PRC-079") } },
    );
    approach(game, "archives");
    game.passWindow();
    const p = game.playerOne;
    p.choose("skipHeat");
    passReactions(game);
    if (count === 5) {
      p.choose("take");
      expect(p.board.archives.map((c) => c.definition?.id)).toEqual([
        "PRC-033",
        "PRC-034",
        "PRC-046",
        "PRC-056",
        "PRC-047",
      ]);
      expect(p.board.shards).toBe(0);
    } else {
      expect(() => p.choose("take")).toThrow();
      expect(p.board.shards).toBe(2);
      expect(p.board.networkCount).toBe(count);
    }
  }
});
