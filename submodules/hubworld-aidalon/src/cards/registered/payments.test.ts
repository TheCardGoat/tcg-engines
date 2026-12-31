import { expect, test } from "bun:test";
import { HubworldTestEngine } from "../../testing/test-engine";
import { approach, engage, passReactions } from "../../testing/registered";
const instant = { phase: "instant" } as const;
const gate = { card: "PRC-033", forged: true };
const hidden = { card: "PRC-046" };
const face = (card: string) => ({ card, forged: true });

test("pp18,21 · Zeb Zed Zarlo can give heat only on a Network approach, or by paying with a front card on discovery", () => {
  for (const district of ["network", "archives"] as const) {
    const game = HubworldTestEngine.create({ actionsTaken: 1, grid: { 4: face("PRC-020") } });
    approach(game, district);
    game.playerTwo.pass();
    if (district === "network") game.playerOne.use("PRC-020");
    else expect(() => game.playerOne.use("PRC-020")).toThrow();
    expect(game.playerTwo.board.heat).toBe(Number(district === "network"));
  }
  const game = HubworldTestEngine.create(
    { actionsTaken: 1 },
    { grid: { 0: { card: "PRC-020" }, 1: hidden, 4: gate } },
  );
  engage(game, false);
  const p = game.playerTwo;
  p.triggerUnopposed();
  expect(() => p.chooseSlot(4)).toThrow();
  p.chooseSlot(1);
  expect(p.board.grid[1]?.exhausted).toBe(true);
  expect(game.playerOne.board.heat).toBe(1);
});

test("p22 · Auntie Ruth only offers a player who can draw", () => {
  const game = HubworldTestEngine.create(
    { network: [], grid: { 2: face("PRC-021") } },
    { council: [], network: ["PRC-033"] },
    instant,
  );
  const p = game.playerOne;
  p.use("PRC-021");
  expect(p.view.moves.map((m) => m.targetSeat)).toEqual([1]);
  p.choose("effect:player:1");
  expect(game.playerTwo.board.council[0]?.definition?.id).toBe("PRC-033");
  expect(p.view.players[1].council[0]?.definition).toBeNull();
  expect(p.board.grid[2]?.exhausted).toBe(true);
});

for (const card of ["PRC-021", "PRC-063"]) {
  test(
    "pp20–22 · " + card + " cipher spends an action only when another action is available",
    () => {
      for (const actions of [1, 2]) {
        const game = HubworldTestEngine.create(
          { actionsTaken: 1, actions },
          { grid: { 0: { card } } },
        );
        engage(game, false);
        const p = game.playerOne;
        if (actions === 2) p.choose("take");
        else expect(() => p.choose("take")).toThrow();
        expect(p.board.actions).toBe(0);
        expect(game.playerTwo.board.grid[0] === null).toBe(actions === 2);
      }
    },
  );
}

for (const [card, slot, target, heat] of [
  ["PRC-045", 0, "PRC-033", false],
  ["PRC-051", 5, "PRC-033", false],
  ["PRC-052", 3, "PRC-103", true],
  ["PRC-066", 6, "PRC-033", true],
] as const) {
  test(
    "pp20,22 · " +
      card +
      " lets the attacker decide and resolves the right consequence when they decline",
    () => {
      for (const decline of [true, false]) {
        const game = HubworldTestEngine.create(
          { actionsTaken: 1, grid: { 4: hidden, [slot]: face(target) } },
          { grid: { 0: { ...face(card), tokens: 1 } } },
        );
        engage(game);
        const p = game.playerOne;
        game.playerTwo.triggerUnopposed();
        expect(p.view.actor).toBe(0);
        expect(() => p.chooseSlot(4)).toThrow();
        if (decline) p.choose("effect:decline");
        else p.chooseSlot(slot);
        expect(p.board.grid[slot]?.exhausted).toBe(!decline);
        expect(p.board.heat).toBe(Number(heat && decline));
        expect(p.view.delve === null).toBe(!heat && decline);
        if (card === "PRC-045") expect(game.playerTwo.board.grid[0]?.tokens).toBe(0);
      }
    },
  );
}

test("p22 · 3Z News Crew lets the defender choose an opposing forged source on discovery", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1, grid: { 0: gate, 1: face("PRC-103"), 8: { card: "PRC-103" } } },
    { grid: { 0: { card: "PRC-052" } } },
  );
  engage(game, false);
  const p = game.playerTwo;
  p.triggerUnopposed();
  expect(p.view.moves.map((m) => m.slot)).toEqual([1]);
  p.chooseSlot(1);
  expect(game.playerOne.board.grid[1]?.exhausted).toBe(true);
});

test("p22 · Loomkeeper requires two Council cards to avoid drawing and lets the defender select a player on discovery", () => {
  for (const count of [1, 2]) {
    const game = HubworldTestEngine.create(
      {
        actionsTaken: 1,
        council: Array<string>(count).fill("PRC-033"),
        network: Array<string>(5).fill("PRC-034"),
      },
      { grid: { 0: face("PRC-059") } },
    );
    engage(game);
    const p = game.playerOne;
    game.playerTwo.triggerUnopposed();
    if (count === 1) {
      expect(() => p.choose("effect:archive")).toThrow();
      p.choose("effect:decline");
    } else p.choose("effect:archive");
    expect(p.board.council).toHaveLength(count === 1 ? 5 : 0);
    expect(p.board.archives).toHaveLength(count === 2 ? 2 : 0);
  }
  const game = HubworldTestEngine.create(
    { actionsTaken: 1 },
    { council: [], network: ["PRC-033", "PRC-034"], grid: { 0: { card: "PRC-059" } } },
  );
  engage(game, false);
  game.playerTwo.triggerUnopposed().choose("effect:player:1");
  expect(game.playerTwo.board.council).toHaveLength(2);
});

test("p22 · Waterfront Soakhouse needs an unforged card and heat", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1 },
    { heat: 1, grid: { 0: face("PRC-062"), 4: gate, 7: hidden } },
  );
  engage(game);
  game.playerTwo.triggerUnopposed().chooseSlot(7);
  expect(game.playerTwo.board.heat).toBe(0);
  expect(game.playerTwo.board.grid[7]?.exhausted).toBe(true);
});

test("p22 · Canalevator distinguishes an optional action spent on confrontation from the later cipher", () => {
  for (const decline of [true, false]) {
    const game = HubworldTestEngine.create(
      { actionsTaken: 1, actions: 2 },
      { grid: { 0: face("PRC-063") } },
    );
    engage(game);
    game.playerTwo.triggerUnopposed();
    game.playerOne.choose(decline ? "effect:decline" : "effect:pay");
    expect(game.playerTwo.board.actions).toBe(decline ? 4 : 3);
    expect(game.playerOne.board.actions).toBe(decline ? 1 : 0);
    game.playerOne.choose("payBarrier");
    expect(game.playerOne.view.moves.some((m) => m.kind === "take")).toBe(decline);
  }
});

test("p22 · Big Rok Bouncer takes the current combined scrap cost and charges its heat cipher separately", () => {
  for (const decline of [true, false]) {
    const game = HubworldTestEngine.create(
      {
        actionsTaken: 1,
        grid: { 0: { ...hidden, forged: true }, 1: { ...gate, exhausted: true } },
      },
      { grid: { 0: face("PRC-068") } },
    );
    engage(game);
    game.playerTwo.triggerUnopposed();
    const p = game.playerOne;
    expect(() => p.choose("effect:pay")).toThrow();
    // Transit Station has printed cost 1 and front-row cost 5.
    p.chooseSlot(0);
    expect(p.board.grid[0]?.exhausted).toBe(false);
    expect(() => p.chooseSlot(1)).toThrow();
    if (decline) p.choose("effect:decline");
    else p.choose("effect:pay").choose("payBarrier").choose("take");
    expect(p.board.grid[0]?.exhausted).toBe(!decline);
    expect(p.board.heat).toBe(decline ? 0 : 1);
    expect(p.view.delve === null).toBe(decline);
  }
});

for (const card of ["PRC-076", "PRC-119"]) {
  test(
    "p22 · " +
      card +
      " cipher excludes exhausted or hidden cards and never commits an incomplete payment",
    () => {
      const game = HubworldTestEngine.create(
        { actionsTaken: 1, grid: { 0: gate, 1: gate, 2: { ...gate, exhausted: true }, 3: hidden } },
        { grid: { 0: { card } } },
      );
      engage(game, false);
      const p = game.playerOne;
      p.choose("take");
      expect(p.view.moves.map((m) => m.slot)).toEqual([0, 1]);
      p.chooseSlot(0);
      expect(() => p.choose("effect:pay")).toThrow();
      p.chooseSlot(1).chooseSlot(0);
      expect(() => p.choose("effect:pay")).toThrow();
      p.chooseSlot(0).choose("effect:pay");
      expect(p.board.grid.slice(0, 2).every((c) => c?.exhausted)).toBe(true);
      expect(game.playerTwo.board.scrap[0].definition?.id).toBe(card);
    },
  );
}

test("pp20–22 · The Honeycomb swaps only opposing cards on confrontation", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1, grid: { 0: gate, 8: hidden } },
    { grid: { 0: face("PRC-076") } },
  );
  engage(game);
  game.playerTwo.triggerUnopposed().chooseSlot(8).chooseSlot(0);
  expect(game.playerOne.board.grid[0]?.forged).toBe(false);
  expect(game.playerOne.board.grid[8]?.forged).toBe(true);
});

test("pp20,22 · each forged Celestial Ball appends one confrontation after all printed instructions", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1, grid: { 2: hidden } },
    { grid: { 0: face("PRC-056"), 1: face("PRC-097"), 3: face("PRC-097"), 4: face("PRC-097") } },
  );
  engage(game);
  const p = game.playerTwo;
  p.triggerUnopposed();
  expect(p.board.shards).toBe(6);
  p.triggerUnopposed();
  game.playerOne.chooseSlot(2);
  expect(game.playerOne.board.grid[2]?.exhausted).toBe(true);
  p.triggerUnopposed();
  expect(game.playerOne.view.moves.map((m) => m.id)).toEqual(["effect:decline"]);
  game.playerOne.choose("effect:decline");
  expect(p.view.delve).toBeNull();
});

test("p22 · Mender Mycologists pays with itself and a facedown card, with a separate facedown cipher", () => {
  const game = HubworldTestEngine.create({ grid: { 1: face("PRC-104"), 4: hidden } });
  const p = game.playerOne;
  p.use("PRC-104").chooseSlot(4);
  expect(p.board.grid[1]?.exhausted).toBe(true);
  expect(p.board.grid[4]?.exhausted).toBe(true);
  expect(p.board.shards).toBe(8);
  const fight = HubworldTestEngine.create(
    { actionsTaken: 1, grid: { 3: hidden } },
    { grid: { 0: { card: "PRC-104" } } },
  );
  engage(fight, false);
  fight.playerOne.choose("take").chooseSlot(3);
  expect(fight.playerOne.board.grid[3]?.exhausted).toBe(true);
});

test("pp18–19 · Capsule-Man Vendo only steals from an attacker approaching an adjacent forged card", () => {
  for (const forged of [true, false]) {
    const game = HubworldTestEngine.create(
      { actionsTaken: 1, shards: 1 },
      { grid: { 0: { ...gate, forged }, 1: face("PRC-119"), 4: face("PRC-119") } },
    );
    const p = game.playerTwo;
    game.playerOne.delve("archives");
    passReactions(game);
    expect(() => p.use(p.board.grid[4]!)).toThrow();
    if (forged) p.use(p.board.grid[1]!);
    else expect(() => p.use(p.board.grid[1]!)).toThrow();
    expect(game.playerOne.board.shards).toBe(forged ? 0 : 1);
    expect(p.board.shards).toBe(forged ? 6 : 5);
  }
});
