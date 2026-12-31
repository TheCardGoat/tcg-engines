import { expect, test } from "bun:test";
import { HubworldTestEngine } from "../../testing/test-engine";
import { approach, engage, passReactions } from "../../testing/registered";
const instant = { phase: "instant" } as const;

test("pp14,17,22 · Big Varna Gorvis compares Council sizes before spending the action and exhausting", () => {
  for (const other of [[], ["PRC-033"]]) {
    const game = HubworldTestEngine.create(
      { shards: 0, council: ["PRC-033"], grid: { 5: { card: "PRC-022", forged: true } } },
      { council: other },
    );
    const p = game.playerOne;
    if (other.length) expect(() => p.use("PRC-022")).toThrow();
    else p.use("PRC-022");
    expect(p.board.shards).toBe(other.length ? 0 : 3);
    expect(p.board.actions).toBe(other.length ? 3 : 2);
    expect(p.board.grid[5]?.exhausted).toBe(!other.length);
  }
});

test("pp13,22 · forging another Big Varna Gorvis secures the old unique agent for the rival", () => {
  const game = HubworldTestEngine.create(
    { grid: { 1: { card: "PRC-022", forged: true }, 6: { card: "PRC-022" } } },
    {},
    instant,
  );
  game.playerOne.forge(game.playerOne.board.grid[6]!);
  expect(game.playerOne.board.grid[1]).toBeNull();
  expect(game.playerOne.board.grid[6]?.forged).toBe(true);
  expect(game.playerTwo.board.score.map((c) => c.definition?.id)).toEqual(["PRC-022"]);
});

test("p22 · Big Varna Gorvis on discovery archives as much as possible and never shows the hidden card", () => {
  for (const network of [[], ["PRC-136"]]) {
    const game = HubworldTestEngine.create(
      { actionsTaken: 1, council: ["PRC-128"], network },
      { council: ["PRC-033", "PRC-033"], grid: { 0: { card: "PRC-022" } } },
    );
    engage(game, false);
    game.playerTwo.triggerUnopposed();
    expect(game.playerOne.board.council).toHaveLength(0);
    expect(game.playerOne.board.networkCount).toBe(0);
    expect(game.playerOne.board.archives.map((c) => c.definition?.id)).toEqual([
      "PRC-128",
      ...network,
    ]);
    expect(game.playerTwo.view.players[0].archives.every((c) => !c.definition)).toBe(true);
  }
});

for (const forged of [true, false]) {
  test(
    "pp20–22 · Eye Enforcers pays one shard and archives the correct count on " +
      (forged ? "confrontation" : "discovery"),
    () => {
      for (const shards of [0, 1]) {
        const game = HubworldTestEngine.create(
          { actionsTaken: 1, council: ["PRC-033", "PRC-033"] },
          { shards, grid: { 0: { card: "PRC-038", forged } } },
        );
        engage(game, forged);
        if (shards) game.playerTwo.triggerUnopposed();
        else expect(() => game.playerTwo.triggerUnopposed()).toThrow();
        expect(game.playerOne.board.archives).toHaveLength(shards ? (forged ? 1 : 2) : 0);
        expect(game.playerTwo.board.shards).toBe(0);
      }
    },
  );

  for (const [card, heat, shards, attackerHeat, gain] of [
    ["PRC-056", 0, 3, 0, 1],
    ["PRC-067", 0, 3, forged ? 1 : 2, 0],
    ["PRC-071", 0, 3, 1, 0],
    ["PRC-075", 2, 3, 0, 1],
  ] as const) {
    test(
      "p22 · " + card + " resolves its " + (forged ? "confront" : "discover") + " instruction once",
      () => {
        const game = HubworldTestEngine.create(
          { actionsTaken: 1, shards: 4 },
          { shards, heat, grid: { 0: { card, forged } } },
        );
        engage(game, forged);
        game.playerTwo.triggerUnopposed();
        expect(game.playerOne.board.heat).toBe(attackerHeat);
        expect(game.playerTwo.board.heat).toBe(heat + Number(card === "PRC-067"));
        expect(game.playerOne.board.shards).toBe(card === "PRC-075" ? 3 : 4);
        expect(game.playerTwo.board.shards).toBe(shards + gain);
        expect(() => game.playerTwo.triggerUnopposed()).toThrow();
      },
    );
  }
}

test("p22 · Wary Locals and Orobo Plaza cannot resolve an ineffective discovery", () => {
  for (const [card, heat, shards] of [
    ["PRC-071", 0, 4],
    ["PRC-075", 1, 4],
    ["PRC-075", 2, 0],
  ] as const) {
    const game = HubworldTestEngine.create(
      { actionsTaken: 1, shards },
      { shards: 4, heat, grid: { 0: { card } } },
    );
    engage(game, false);
    expect(game.playerOne.view.phase).toBe("scrap");
  }
});

test("p22 · the Analyst checks three Archives cards on confrontation and pays a different requirement on discovery", () => {
  for (const forged of [true, false])
    for (const enough of [true, false]) {
      const game = HubworldTestEngine.create(
        { actionsTaken: 1 },
        {
          network: enough ? ["PRC-033"] : [],
          shards: 0,
          archives: Array<string>(enough ? 3 : 2).fill("PRC-033"),
          grid: { 0: { card: "PRC-039", forged } },
        },
      );
      engage(game, forged);
      if (enough) game.playerTwo.triggerUnopposed();
      else expect(() => game.playerTwo.triggerUnopposed()).toThrow();
      expect(game.playerTwo.board.shards).toBe(enough ? (forged ? 2 : 3) : 0);
      expect(game.playerTwo.board.archives).toHaveLength(enough ? (forged ? 3 : 4) : 2);
    }
});

test("pp18,20 · Street Parade and Salvage Rats have separate Rush prices", () => {
  for (const [card, price] of [
    ["PRC-072", 4],
    ["PRC-061", 5],
  ] as const) {
    const game = HubworldTestEngine.create({ council: [card], shards: price }, {}, instant);
    game.playerOne.rush(card, 3);
    expect(game.playerOne.board.shards).toBe(0);
    expect(game.playerOne.board.grid[3]?.forged).toBe(true);
    const poor = HubworldTestEngine.create({ council: [card], shards: price - 1 }, {}, instant);
    expect(() => poor.playerOne.rush(card, 3)).toThrow();
  }
  for (const slot of [1, 3, 4]) {
    const game = HubworldTestEngine.create(
      { actionsTaken: 1 },
      { grid: { 0: { card: "PRC-061", forged: true }, [slot]: { card: "PRC-033" } } },
    );
    engage(game);
    if (slot !== 4) game.playerTwo.triggerUnopposed();
    else expect(() => game.playerTwo.triggerUnopposed()).toThrow();
    expect(game.playerTwo.board.shards).toBe(slot === 4 ? 5 : 7);
  }
});

test("pp18,22 · the Bank adds its cache on forge and spends one cached shard per confrontation", () => {
  const game = HubworldTestEngine.create({ actionsTaken: 1 }, { grid: { 0: { card: "PRC-044" } } });
  game.playerOne.delve("archives");
  passReactions(game);
  const p = game.playerTwo;
  p.forge("PRC-044").use("PRC-044");
  expect(p.board.grid[0]?.tokens).toBe(2);
  passReactions(game);
  game.passWindow();
  game.playerOne.choose("confront");
  passReactions(game);
  p.triggerUnopposed();
  expect(p.board.grid[0]?.tokens).toBe(1);
  expect(p.board.shards).toBe(7);
  const empty = HubworldTestEngine.create(
    { actionsTaken: 1 },
    { grid: { 0: { card: "PRC-044", forged: true } } },
  );
  engage(empty);
  expect(empty.playerOne.view.phase).toBe("barrier");
});

test("p18 · Exclusive CryoSpa cannot pay without a token or ready an active seeker", () => {
  for (const tokens of [0, 1])
    for (const seekerExhausted of [true, false]) {
      const game = HubworldTestEngine.create(
        { seekerExhausted, grid: { 1: { card: "PRC-088", forged: true, tokens } } },
        {},
        instant,
      );
      const p = game.playerOne;
      if (tokens && seekerExhausted) p.use("PRC-088");
      else expect(() => p.use("PRC-088")).toThrow();
      expect(p.board.seeker.exhausted).toBe(!tokens && seekerExhausted);
      expect(p.board.grid[1]).toMatchObject({
        tokens: seekerExhausted ? 0 : tokens,
        exhausted: Boolean(tokens && seekerExhausted),
      });
    }
});

test("pp18–21 · Ttakjaw Scavenger requires a district approach, Captain Tal and Closed-Door Meeting require a completed Network breach", () => {
  const game = HubworldTestEngine.create(
    {
      seeker: "PRC-004",
      actionsTaken: 1,
      grid: { 0: { card: "PRC-095", forged: true, tokens: 2 } },
      council: ["PRC-136"],
    },
    { network: ["PRC-033", "PRC-034", "PRC-069"], heat: 0 },
  );
  const p = game.playerOne;
  approach(game);
  game.playerTwo.pass();
  p.use("PRC-095");
  expect(p.board.grid[0]).toMatchObject({ tokens: 1, exhausted: true });
  expect(game.playerTwo.board.archives[0].definition?.id).toBe("PRC-033");
  game.passWindow();
  p.choose("skipHeat");
  game.playerTwo.pass();
  p.use("PRC-004").use("PRC-136");
  expect(p.board.seeker.exhausted).toBe(true);
  expect(game.playerTwo.board.archives.map((c) => c.definition?.id)).toEqual([
    "PRC-033",
    "PRC-034",
    "PRC-069",
  ]);
  expect(p.board.scrap[0].definition?.id).toBe("PRC-136");
});

test("pp18–22 · Wall Wizards checks heat and both sources of extra actions survive a completed breach", () => {
  for (const heat of [1, 2]) {
    const game = HubworldTestEngine.create(
      {
        heat,
        actionsTaken: 1,
        actions: 1,
        council: ["PRC-157"],
        grid: { 3: { card: "PRC-117", forged: true }, 8: { card: "PRC-118", forged: true } },
      },
      { heat: 0 },
    );
    const p = game.playerOne;
    approach(game, "archives");
    game.passWindow();
    p.choose("skipHeat");
    game.playerTwo.pass();
    if (heat === 2) p.use("PRC-118");
    else expect(() => p.use("PRC-118")).toThrow();
    p.use("PRC-117").use("PRC-157");
    passReactions(game);
    expect(p.board.actions).toBe(2);
    expect(p.board.shards).toBe(heat === 2 ? 7 : 5);
    expect(p.board.grid[3]?.exhausted).toBe(true);
  }
});

test("pp18,22 · Trading Secrets must pay two full cards and Finders Keepers can draw from an empty Network", () => {
  for (const count of [1, 2]) {
    const game = HubworldTestEngine.create(
      { network: Array<string>(count).fill("PRC-033"), council: ["PRC-128", "PRC-159"] },
      {},
      instant,
    );
    const p = game.playerOne;
    if (count === 1) expect(() => p.use("PRC-128")).toThrow();
    else p.use("PRC-128");
    expect(p.board.archives).toHaveLength(count === 2 ? 2 : 0);
    game.passWindow();
    p.use("PRC-159");
    expect(p.board).toMatchObject({ networkCount: 0, heat: 1, shards: count === 2 ? 11 : 9 });
    expect(p.board.actions).toBe(2);
  }
});

test("pp14,22 · Time and a Half checks the heat difference at use", () => {
  for (const heat of [2, 3]) {
    const game = HubworldTestEngine.create({ heat: 1, council: ["PRC-151"] }, { heat });
    if (heat === 2) expect(() => game.playerOne.use("PRC-151")).toThrow();
    else game.playerOne.use("PRC-151");
    expect(game.playerOne.board.shards).toBe(heat === 2 ? 5 : 10);
  }
});

test("p18 · Furloughed needs a delve, opposing heat and at least one opposing shard", () => {
  for (const shards of [0, 1, 5]) {
    const game = HubworldTestEngine.create(
      { actionsTaken: 1, council: ["PRC-149"] },
      { heat: 2, shards },
      instant,
    );
    const p = game.playerOne;
    expect(() => p.use("PRC-149")).toThrow();
    game.passWindow();
    p.delve("archives");
    passReactions(game);
    game.playerTwo.pass();
    if (shards) p.use("PRC-149");
    else expect(() => p.use("PRC-149")).toThrow();
    expect(game.playerTwo.board).toMatchObject({
      heat: shards ? 1 : 2,
      shards: Math.max(0, shards - 3),
    });
  }
});

test("p22 · Lost Byway can lose a heat on forging but cannot trigger ineffectively", () => {
  for (const heat of [0, 1]) {
    const game = HubworldTestEngine.create({ heat, grid: { 3: { card: "PRC-103" } } }, {}, instant);
    const p = game.playerOne;
    p.forge("PRC-103");
    if (heat) p.use("PRC-103");
    else expect(() => p.use("PRC-103")).toThrow();
    expect(p.board.heat).toBe(0);
  }
});
