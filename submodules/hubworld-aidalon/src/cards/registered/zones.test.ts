import { expect, test } from "bun:test";
import { HubworldTestEngine } from "../../testing/test-engine";
import { approach, engage, passReactions } from "../../testing/registered";
const instant = { phase: "instant" } as const;
const gate = { card: "PRC-033", forged: true };
const hidden = { card: "PRC-046" };
const face = (card: string) => ({ card, forged: true });

test("pp14,18,22 · Vesheve can use the card just archived, even if both districts were empty", () => {
  const game = HubworldTestEngine.create(
    { seeker: "PRC-002", archives: [], network: [], grid: { 1: gate, 8: hidden } },
    {},
    instant,
  );
  const p = game.playerOne;
  p.use("PRC-002");
  expect(() => p.chooseSlot(1)).toThrow();
  p.chooseSlot(8);
  expect(p.board.archives).toHaveLength(1);
  expect(game.playerTwo.view.players[0].archives[0].definition).toBeNull();
  p.chooseCard("PRC-046");
  expect(p.board.archives).toHaveLength(0);
  expect(p.board.networkCount).toBe(1);
  expect(p.board.seeker.exhausted).toBe(true);
  expect(p.board.grid[8]).toBeNull();
});

test("pp17,18 · Doctor Twilight archives then draws, while Private Exobridge consumes an action for shards", () => {
  for (const card of ["PRC-011", "PRC-082"]) {
    const game = HubworldTestEngine.create(
      { shards: 0, council: ["PRC-033"], network: ["PRC-034"], grid: { 0: face(card) } },
      {},
      card === "PRC-011" ? instant : {},
    );
    const p = game.playerOne;
    p.use(card).chooseCard("PRC-033");
    expect(p.board.grid[0]?.exhausted).toBe(true);
    expect(p.board.actions).toBe(card === "PRC-011" ? 3 : 2);
    expect(p.board.shards).toBe(card === "PRC-011" ? 2 : 3);
    expect(p.board.archives[0].definition?.id).toBe("PRC-033");
    expect(p.board.council.length).toBe(Number(card === "PRC-011"));
  }
});

test("pp21–22 · Doctor Twilight moves a Scrap card to Archives on discovery. Echothread Registry does this after a breach", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1, scrap: ["PRC-033"], grid: { 1: face("PRC-083") } },
    { heat: 1, network: ["PRC-011"], scrap: ["PRC-034"] },
  );
  approach(game);
  game.passWindow();
  const p = game.playerOne;
  p.choose("skipHeat");
  passReactions(game);
  game.playerTwo.triggerUnopposed().chooseCard("PRC-034");
  expect(p.view.players[1].archives[0].definition).toBeNull();
  expect(p.view.players[1].knownDistricts?.archives?.[0].id).toBe("PRC-034");
  p.choose("leave");
  game.playerTwo.pass();
  p.use("PRC-083").chooseCard("PRC-033");
  expect(p.board.grid[1]?.exhausted).toBe(true);
  expect(p.board.scrap).toHaveLength(0);
  expect(p.board.archives[0].definition?.id).toBe("PRC-033");
});

for (const forged of [true, false]) {
  test(
    "pp20–22 · Echopomp Embracer draws after restoring a card, including during " +
      (forged ? "confrontation" : "discovery"),
    () => {
      const game = HubworldTestEngine.create(
        { actionsTaken: 1 },
        {
          council: [],
          network: [],
          archives: ["PRC-033"],
          grid: { 0: { card: "PRC-037", forged } },
        },
      );
      engage(game, forged);
      game.playerTwo.triggerUnopposed().chooseCard("PRC-033");
      expect(game.playerTwo.board.council[0].definition?.id).toBe("PRC-033");
      expect(game.playerTwo.board.archives).toHaveLength(0);
      expect(game.playerTwo.board.networkCount).toBe(0);
    },
  );
}

test("pp20–22 · Probabilities Exchange lets the attacker choose and checks its cipher after shuffling", () => {
  for (const network of [[], ["PRC-033", "PRC-034"]]) {
    const game = HubworldTestEngine.create(
      { actionsTaken: 1, network, grid: { 8: hidden } },
      { grid: { 0: face("PRC-053") } },
    );
    engage(game);
    const p = game.playerOne;
    game.playerTwo.triggerUnopposed();
    expect(game.playerTwo.view.moves).toHaveLength(0);
    p.chooseSlot(8).choose("payBarrier");
    expect(p.board.grid[8]).toBeNull();
    expect(p.board.networkCount).toBe(network.length + 1);
    if (network.length) {
      p.choose("take");
      expect(p.board.archives).toHaveLength(3);
      expect(p.board.networkCount).toBe(0);
    } else expect(() => p.choose("take")).toThrow();
  }
});

test("p22 · Wirecrawler moves a hidden random Council card without revealing the chosen face", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1, council: ["PRC-033", "PRC-034"], network: [] },
    { grid: { 0: face("PRC-058") } },
  );
  engage(game);
  game.playerTwo.triggerUnopposed();
  expect(game.playerOne.board.networkCount).toBe(1);
  expect(game.playerOne.board.council).toHaveLength(1);
  expect(game.playerTwo.view.players[0].council[0].definition).toBeNull();
  expect(game.playerTwo.view.log.join(" ")).not.toContain("Barbican Gate");
});

test("p22 · 508 Dockyard cannot recycle a moment on confrontation and cannot recover itself on discovery", () => {
  for (const forged of [true, false]) {
    const game = HubworldTestEngine.create(
      { actionsTaken: 1 },
      {
        grid: { 0: { card: "PRC-065", forged } },
        network: [],
        council: [],
        scrap: ["PRC-144", "PRC-033"],
      },
    );
    engage(game, forged);
    const p = game.playerTwo;
    p.triggerUnopposed();
    if (forged) expect(() => p.chooseCard("PRC-144")).toThrow();
    else expect(() => p.chooseCard("PRC-065")).toThrow();
    p.chooseCard("PRC-033");
    expect(p.board.council[0].definition?.id).toBe("PRC-033");
    passReactions(game);
    expect(p.view.phase).toBe(forged ? "barrier" : "passSlot");
    expect(p.board.scrap).toHaveLength(forged ? 1 : 2);
  }
});

test("p21 · 508 Dockyard can leave a district discovery without returning to the top or being scrapped twice", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1 },
    { heat: 1, network: ["PRC-065"], scrap: ["PRC-033"], council: [] },
  );
  approach(game);
  game.passWindow();
  game.playerOne.choose("skipHeat");
  passReactions(game);
  const p = game.playerTwo;
  p.triggerUnopposed().chooseCard("PRC-033");
  expect(p.view.engaged).toBeNull();
  expect(p.board.scrap.map((c) => c.definition?.id)).toEqual(["PRC-065"]);
  expect(p.board.networkCount).toBe(0);
  expect(p.view.setAside).toHaveLength(0);
});

test("pp18,21 · Shutterbug scrapping and shuffling erases old knowledge of the top card", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1 },
    { heat: 1, network: ["PRC-033"], archives: ["PRC-034"], grid: { 0: face("PRC-077") } },
  );
  approach(game);
  game.passWindow();
  game.playerOne.choose("skipHeat");
  passReactions(game);
  game.playerTwo.choose("skipTrigger");
  game.playerOne.choose("leave");
  passReactions(game);
  const p = game.playerTwo;
  expect(game.playerOne.view.players[1].knownNetwork?.[0].id).toBe("PRC-033");
  if (p.view.actor === 0) game.playerOne.pass();
  p.use("PRC-077").chooseCard("PRC-034");
  expect(p.board.grid[0]).toBeNull();
  expect(p.board.networkCount).toBe(2);
  expect(p.board.scrap[0].definition?.id).toBe("PRC-077");
  expect(game.playerOne.view.players[1].knownNetwork).toEqual([]);
});

test("pp18,22 · Presidio Commons draws before its private choice, then its cipher can give away an agent", () => {
  const game = HubworldTestEngine.create(
    { grid: { 1: face("PRC-080") }, network: ["PRC-017", "PRC-033"], council: [] },
    {},
    instant,
  );
  const p = game.playerOne;
  p.use("PRC-080");
  expect(p.board.council).toHaveLength(2);
  expect(game.playerTwo.view.moves).toHaveLength(0);
  p.chooseCard("PRC-017");
  expect(p.board.archives[0].definition?.id).toBe("PRC-017");
  const fight = HubworldTestEngine.create(
    { actionsTaken: 1, archives: ["PRC-017"] },
    { grid: { 0: { card: "PRC-080" } } },
  );
  engage(fight, false);
  fight.playerOne.choose("take").chooseCard("PRC-017");
  expect(fight.playerTwo.board.score[0].definition?.id).toBe("PRC-017");
  expect(fight.playerTwo.board.scrap[0].definition?.id).toBe("PRC-080");
});

test("pp18,21 · Old Freighter’s Folly uses one heat and a private Council card only at the Council", () => {
  for (const district of ["archives", "council"] as const) {
    const game = HubworldTestEngine.create({
      actionsTaken: 1,
      heat: 1,
      council: ["PRC-033"],
      grid: { 0: face("PRC-109") },
    });
    approach(game, district);
    game.playerTwo.pass();
    const p = game.playerOne;
    if (district === "council") p.use("PRC-109").chooseCard("PRC-033");
    else expect(() => p.use("PRC-109")).toThrow();
    expect(p.board.heat).toBe(Number(district !== "council"));
    expect(game.playerTwo.board.heat).toBe(Number(district === "council"));
    expect(p.board.archives).toHaveLength(Number(district === "council"));
  }
});

test("p18 · Stray Olo leaves before the target is readied, and excludes obstacles", () => {
  const game = HubworldTestEngine.create(
    {
      grid: {
        0: face("PRC-110"),
        3: { ...gate, exhausted: true },
        4: { ...face("PRC-103"), exhausted: true },
      },
    },
    {},
    instant,
  );
  const p = game.playerOne;
  p.use("PRC-110");
  expect(p.board.archives[0].definition?.id).toBe("PRC-110");
  expect(p.view.moves.map((m) => m.slot)).toEqual([4]);
  p.chooseSlot(4);
  expect(p.board.grid[4]?.exhausted).toBe(false);
});

test("p22 · Export Policy checks the Archives before paying a cost that can immediately win for the rival", () => {
  const game = HubworldTestEngine.create(
    { council: ["PRC-125"], archives: ["PRC-017"] },
    { score: ["PRC-013", "PRC-016"] },
  );
  const p = game.playerOne;
  p.use("PRC-125").chooseCard("PRC-017");
  expect(p.view.winner).toBe(1);
  expect(p.board.shards).toBe(5);
  expect(p.view.moves).toHaveLength(0);
  const another = HubworldTestEngine.create({ council: ["PRC-125"], archives: ["PRC-033"] });
  another.playerOne.use("PRC-125").chooseCard("PRC-033");
  expect(another.playerOne.board.shards).toBe(9);
});

test("p22 · Public Appearance shows an agent but reveals no other card and does not discover it", () => {
  const game = HubworldTestEngine.create({
    council: ["PRC-130", "PRC-017", "PRC-033"],
    archives: ["PRC-013"],
    network: ["PRC-034"],
  });
  const p = game.playerOne;
  p.use("PRC-130");
  expect(p.view.moves).toHaveLength(2);
  expect(() => p.chooseCard("PRC-033")).toThrow();
  p.chooseCard("PRC-017");
  expect(game.playerTwo.view.log.at(-1)).toContain("Prime Treasurer Geel");
  expect(game.playerTwo.view.players[0].knownDistricts?.council?.map((c) => c.id)).toEqual([
    "PRC-017",
  ]);
  expect(game.playerTwo.view.players[0].council.every((c) => !c.definition)).toBe(true);
  expect(p.board.shards).toBe(9);
  expect(p.board.council.length).toBe(3);
});

test("p22 · Above the Noise needs heat and Satisfaction Guaranteed needs a ready front card", () => {
  const game = HubworldTestEngine.create(
    { heat: 1, grid: { 0: gate, 6: hidden }, council: ["PRC-134", "PRC-137"] },
    {},
    instant,
  );
  const p = game.playerOne;
  p.use("PRC-134").chooseSlot(6);
  expect(p.board.heat).toBe(0);
  expect(p.board.archives).toHaveLength(1);
  game.passWindow();
  p.use("PRC-137").chooseSlot(0);
  expect(p.board.grid[0]?.exhausted).toBe(true);
  expect(p.board.shards).toBe(8);
});

test("p22 · VIP Treatment cannot archive the only eligible target and does not name a hidden opposing card", () => {
  const game = HubworldTestEngine.create(
    { grid: { 2: gate, 4: { ...hidden, exhausted: true } }, council: ["PRC-139"] },
    {},
    instant,
  );
  const p = game.playerOne;
  p.use("PRC-139");
  expect(p.view.moves.map((m) => m.slot)).toEqual([4]);
  p.chooseSlot(4).chooseSlot(2);
  expect(p.board.grid[2]?.exhausted).toBe(true);
  const next = HubworldTestEngine.create(
    { grid: { 0: gate }, council: ["PRC-139"] },
    { grid: { 5: hidden } },
    instant,
  );
  next.playerOne.use("PRC-139").chooseSlot(0);
  expect(next.playerOne.view.moves[0].label).toContain("facedown card");
  next.playerOne.chooseSlot(5);
  expect(next.playerTwo.board.grid[5]?.exhausted).toBe(true);
});

test("p22 · Mass Production exhausts exactly three, even when a fourth is available", () => {
  const game = HubworldTestEngine.create(
    {
      grid: { 2: gate, 4: hidden, 5: gate, 8: hidden },
      network: ["PRC-033"],
      council: ["PRC-140"],
    },
    {},
    instant,
  );
  const p = game.playerOne;
  p.use("PRC-140").chooseSlot(4).chooseSlot(2);
  expect(() => p.choose("effect:pay")).toThrow();
  p.chooseSlot(8);
  expect(() => p.chooseSlot(5)).toThrow();
  p.choose("effect:pay");
  expect(p.board.grid.filter((c) => c?.exhausted)).toHaveLength(3);
  expect(p.board.shards).toBe(8);
  expect(p.board.council[0].definition?.id).toBe("PRC-033");
});

test("pp18,22 · Rummaging for Parts makes two different private selections or as many as possible", () => {
  for (const count of [1, 2]) {
    const game = HubworldTestEngine.create(
      { network: ["PRC-033", "PRC-034"].slice(0, count), council: ["PRC-150"] },
      {},
      instant,
    );
    const p = game.playerOne;
    p.use("PRC-150");
    expect(game.playerTwo.view.moves).toHaveLength(0);
    p.chooseCard("PRC-033");
    if (count === 2) {
      expect(() => p.chooseCard("PRC-033")).toThrow();
      p.chooseCard("PRC-034");
    }
    expect(p.board.council).toHaveLength(0);
    expect(p.board.networkCount).toBe(count);
    expect(p.board.scrap[0].definition?.id).toBe("PRC-150");
  }
});

test("p22 · Routine Maintenance checks the opposing cost and spends the facedown card after a breach", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1, grid: { 1: hidden }, council: ["PRC-152"] },
    { grid: { 0: face("PRC-064"), 1: face("PRC-072") } },
  );
  approach(game);
  game.passWindow();
  const p = game.playerOne;
  p.choose("skipHeat");
  game.playerTwo.pass();
  p.use("PRC-152").chooseSlot(1);
  expect(p.view.moves.map((m) => m.slot)).toEqual([1]);
  p.chooseSlot(1);
  expect(p.board.grid[1]?.exhausted).toBe(true);
  expect(game.playerTwo.board.grid[1]?.forged).toBe(false);
});
