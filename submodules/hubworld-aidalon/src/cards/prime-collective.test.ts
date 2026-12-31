import { expect, test } from "bun:test";
import { applyMove, cards, createGame, getLegalMoves, projectGame, starterDecks } from "../index";
import { approach as approachDistrict, passReactions } from "../testing/registered";
import { HubworldTestEngine } from "../testing/test-engine";
import { newDelve } from "../flow";
import { collectShards, effectiveBarrier, effectiveScrap } from "../effects";
import type { Card, GameState, Phase, Seat } from "../types";

function setup(phase: Phase = "action", seeker = "PRC-001"): GameState {
  let game = createGame({ seed: 12, decks: [seeker, "PRC-003"], firstPlayer: 0 });
  game = applyMove(game, 0, "mulliganConfirm");
  game = applyMove(game, 1, "mulliganConfirm");
  for (const p of game.players) {
    p.network.push(...p.council);
    p.council = [];
  }
  game.phase = phase;
  return game;
}
function pick(
  game: GameState,
  seat: Seat,
  id: string,
  zone: "council" | "top" | number,
  forged = true,
): Card {
  const player = game.players[seat];
  const i = player.network.findIndex((c) => c.def === id);
  if (i < 0) throw new Error(`Missing ${id}`);
  const card = player.network.splice(i, 1)[0];
  if (zone === "council") player.council.push(card);
  else if (zone === "top") player.network.unshift(card);
  else {
    player.grid[zone] = card;
    card.forged = forged;
  }
  return card;
}
const play = (g: GameState, id: string) => applyMove(g, g.actor, id);
const moves = (g: GameState) => getLegalMoves(g, g.actor).map((m) => m.id);
const use = (card: Card, i = 0) => `ability:${card.id}:${i}`;
function encounter(g: GameState, slot: number, district: "archives" | "council" | "network") {
  g.delve = newDelve(1, district);
  g.delve.row = Math.floor(slot / 3);
  g.actor = 1;
  g.active = 1;
  g.phase = "encounter";
}

test("four seekers, six distinct agents and two copies of each other printed card match the print-and-play sheets", () => {
  expect(Object.keys(cards)).toHaveLength(25);
  expect(starterDecks.map((deck) => deck.seeker)).toEqual([
    "PRC-001",
    "PRC-003",
    "PRC-005",
    "PRC-008",
  ]);
  for (const deck of starterDecks) {
    expect(deck.cards).toHaveLength(36);
    expect(deck.cards.filter((id) => cards[id].type === "agent")).toHaveLength(6);
    for (const id of new Set(deck.cards))
      expect(deck.cards.filter((other) => other === id)).toHaveLength(
        cards[id].type === "agent" ? 1 : 2,
      );
    expect([cards[deck.seeker].shardLimit, cards[deck.seeker].councilLimit]).toEqual([10, 5]);
  }
  expect(cards["PRC-034"].barrier).toBe(0);
  expect(cards["PRC-090"].barrier).toBeUndefined();
  expect(cards["PRC-122"].scrap).toBeUndefined();
});

// Printed costs and collection symbols on sheets 3–7 of the publisher's Prime Collective deck.
// A blank value differs from a printed zero, especially for barriers and scrap costs.
test("every print-and-play card has its printed costs and collection icons", () => {
  const values: [string, number | null, number | null, number | null, "shard" | "card" | null][] = [
    // Card number, shard cost, barrier cost, scrap cost, collection icon
    ["001", null, null, null, "shard"],
    ["003", null, null, null, "card"],
    ["005", null, null, null, "shard"],
    ["008", null, null, null, "card"],
    ["013", 2, 3, 2, "shard"],
    ["016", 3, 3, 1, "shard"],
    ["019", 2, 4, 1, "card"],
    ["026", 1, 3, 2, "shard"],
    ["027", 2, 2, 3, "card"],
    ["029", 4, 2, 4, "card"],
    ["033", 1, 1, 3, null],
    ["034", 0, 0, 2, null],
    ["047", 2, 2, 4, null],
    ["055", 1, 1, 3, null],
    ["069", 2, 2, 3, null],
    ["078", 2, null, 4, "card"],
    ["089", 3, null, 3, "shard"],
    ["090", 1, null, 3, "shard"],
    ["111", 2, null, 3, "shard"],
    ["112", 2, null, 4, null],
    ["122", 0, null, null, null],
    ["135", 0, null, null, null],
    ["143", 1, null, null, null],
    ["144", 0, null, null, null],
    ["154", 1, null, null, null],
  ];
  expect(values.map(([n]) => `PRC-${n}`).sort()).toEqual(Object.keys(cards).sort());
  for (const [number, cost, barrier, scrap, icon] of values) {
    const card = cards[`PRC-${number}`];
    expect([card.id, card.cost ?? null, card.barrier ?? null, card.scrap ?? null]).toEqual([
      `PRC-${number}`,
      cost,
      barrier,
      scrap,
    ]);
    expect([card.id, card.collectShards ?? 0, card.collectCards ?? 0]).toEqual([
      `PRC-${number}`,
      Number(icon === "shard"),
      Number(icon === "card"),
    ]);
  }
});

test("Bo Pax counts unexhausted facedown cards; Goldie requires strictly less heat than the rival", () => {
  let g = setup("action", "PRC-003");
  const bo = g.players[0].seeker;
  expect(moves(g)).not.toContain(use(bo));
  pick(g, 0, "PRC-034", 2, false);
  g = play(g, use(bo));
  expect(g.players[1].heat).toBe(1);
  expect(g.players[0].seeker.exhausted).toBe(true);
  g = setup("action", "PRC-005");
  const goldie = g.players[0].seeker;
  expect(moves(g)).not.toContain(use(goldie));
  g.players[1].heat = 1;
  g = play(g, use(goldie));
  expect([g.players[0].shards, g.players[0].council.length]).toEqual([7, 1]);
});

test("Gargala can only ready an exhausted seeker; Cooling Off and Recalibrate require a possible effect", () => {
  let g = setup("instant");
  const gargala = pick(g, 0, "PRC-016", 4);
  const recalibrate = pick(g, 0, "PRC-144", "council");
  const cooling = pick(g, 0, "PRC-143", "council");
  expect(moves(g)).not.toContain(use(gargala));
  g.players[0].seeker.exhausted = true;
  g = play(g, use(gargala));
  expect(g.players[0].seeker.exhausted).toBe(false);
  expect(g.players[0].grid[4]?.exhausted).toBe(true);
  g.players[0].network = [];
  g.players[1].network = [];
  expect(moves(g)).not.toContain(use(recalibrate));
  g.phase = "action";
  expect(moves(g)).not.toContain(use(cooling));
  g.players[1].heat = 1;
  g = play(g, use(cooling));
  expect(moves(g)).toEqual(["effect:player:1"]);
  g = play(g, "effect:player:1");
  expect(g.players[1].heat).toBe(0);
  expect(g.players[0].shards).toBe(4);
});

test("Ulin stages two cards in distinct slots as a batch and can choose to stop after the first", () => {
  const position = {
    grid: { 8: { card: "Ulin Marr", forged: true } },
    council: ["Barbican Gate", "Ttakjaw Hive"],
  };
  for (const count of [1, 2]) {
    const game = HubworldTestEngine.create(position);
    const player = game.playerOne;
    player.use("Ulin Marr");
    expect(() => player.choose("effect:done")).toThrow();
    player.chooseCard("Barbican Gate").chooseSlot(1);
    expect(player.board.grid[1]).toBeNull();
    expect(() => player.chooseCard("Barbican Gate")).toThrow("Unavailable");
    if (count === 1) player.choose("effect:done");
    else {
      player.chooseCard("Ttakjaw Hive");
      expect(() => player.chooseSlot(1)).toThrow("Unavailable");
      player.chooseSlot(2);
    }
    expect(player.board.grid[1]).toMatchObject({
      definition: { name: "Barbican Gate" },
      forged: false,
    });
    expect(player.board.grid[2]?.definition?.name).toBe(count === 2 ? "Ttakjaw Hive" : undefined);
    expect(player.board.council.length).toBe(2 - count);
    expect(player.board.actions).toBe(2);
    for (let slot = 1; slot <= count; slot++) {
      expect(player.view.phase).toBe("reaction");
      expect(player.view.windowContext?.target?.slot).toBe(slot);
      game.passWindow();
    }
    expect(player.view.phase).toBe("instant");
  }
});

test("Rory swaps with an orthogonally adjacent card; Kryzar may redirect from the rear row to its district", () => {
  let g = setup("instant");
  const rory = pick(g, 0, "PRC-026", 0);
  const other = pick(g, 0, "PRC-090", 1, false);
  const fodder = pick(g, 0, "PRC-033", "council");
  g = play(g, use(rory));
  g = play(g, `effect:hand:${fodder.id}`);
  expect(moves(g)).toEqual(["effect:slot:1", "effect:slot:3"]);
  g = play(g, "effect:slot:1");
  expect(g.players[0].grid.slice(0, 2).map((c) => c?.id)).toEqual([other.id, rory.id]);
  const kryzar = pick(g, 0, "PRC-029", "council");
  const nextFodder = pick(g, 0, "PRC-034", "council");
  g = play(g, `rush:${kryzar.id}:6`);
  expect([g.players[0].shards, g.players[0].grid[6]?.forged]).toEqual([1, true]);
  while (g.reactions.length) g = play(g, "passReaction");
  g.delve = newDelve(0, "council");
  g.delve.row = 2;
  g = play(g, use(kryzar));
  g = play(g, `effect:hand:${nextFodder.id}`);
  expect(moves(g)).toEqual(["effect:slot:4", "effect:slot:6", "effect:slot:8", "effect:slot:10"]);
  g = play(g, "effect:slot:10");
  expect([g.actor, g.delve?.row, g.delve?.district]).toEqual([1, 3, "council"]);
});

test("Baz returns an opponent's private grid card without revealing its name in the choices", () => {
  let g = setup();
  pick(g, 0, "PRC-027", 0, false);
  const target = pick(g, 1, "PRC-033", 4, false);
  encounter(g, 0, "archives");
  g = play(g, "discover");
  g = play(g, "trigger");
  expect(projectGame(g, 0).moves[0].label).not.toContain("Barbican Gate");
  g = play(g, "effect:slot:4");
  expect(g.players[1].council.some((c) => c.id === target.id)).toBe(true);
  expect(g.players[1].grid[4]).toBeNull();
});

test("conditional grid modifiers apply to the right owner, orthogonal neighbours and district path", () => {
  const g = setup();
  const target = pick(g, 0, "PRC-089", 2, false);
  pick(g, 0, "PRC-111", 1);
  pick(g, 0, "PRC-027", 7);
  expect(effectiveScrap(g, 0, target)).toBe(8); // printed 3 + path 3 + Hoard 1 + Baz 1
  g.players[0].grid[2] = null;
  g.players[0].grid[4] = target;
  expect([effectiveScrap(g, 0, target), collectShards(g, 0, target)]).toEqual([5, 2]);
  pick(g, 1, "PRC-078", 4);
  const gate = pick(g, 0, "PRC-033", 0);
  expect(effectiveBarrier(g, 0, gate)).toBe(0);
  g.players[0].grid[0] = null;
  g.players[0].grid[3] = gate;
  expect(effectiveBarrier(g, 0, gate)).toBe(1);
});

test("Hive may cache on forge, then spends a cached shard on confront; Interrogator archives from the bottom", () => {
  let g = setup("instant");
  const hive = pick(g, 0, "PRC-047", 1, false);
  const top = g.players[1].network[0].id;
  g = play(g, `forge:${hive.id}`);
  g = play(g, use(hive));
  expect(g.players[0].grid[1]?.tokens).toBe(2);
  while (g.reactions.length) g = play(g, "passReaction");
  encounter(g, 1, "council");
  g = play(g, "confront");
  g = play(g, "trigger");
  expect(g.players[0].grid[1]?.tokens).toBe(1);
  expect(g.players[1].archives.map((c) => c.id)).toContain(top);
  pick(g, 0, "PRC-034", 2, false);
  const bottom = g.players[1].network.slice(-4).map((c) => c.id);
  encounter(g, 2, "network");
  g = play(g, "discover");
  g = play(g, "trigger");
  expect(g.players[1].archives.slice(-4).map((c) => c.id)).toEqual(bottom.reverse());
});

test("Improvised Catwalk privately shows only its controller the top card and can archive only a moment", () => {
  let g = setup();
  pick(g, 0, "PRC-069", 1, false);
  const top = pick(g, 1, "PRC-144", "top");
  encounter(g, 1, "council");
  g = play(g, "discover");
  g = play(g, "trigger");
  expect(projectGame(g, 0).prompt).toContain("Recalibrate");
  expect(projectGame(g, 1).prompt).not.toContain("Recalibrate");
  g = play(g, "effect:archive");
  expect(g.players[1].archives.map((c) => c.id)).toContain(top.id);
  pick(g, 1, "PRC-034", "top");
  encounter(g, 1, "council");
  g = play(g, "discover");
  g = play(g, "trigger");
  expect(moves(g)).toEqual(["effect:done"]);
});

test("Likely a Trap offers a real grid discovery outside a delve; declining instead awards three shards", () => {
  let g = setup();
  const trap = pick(g, 0, "PRC-122", "council");
  const gate = pick(g, 0, "PRC-033", "council");
  g = play(g, `stage:${gate.id}:2`);
  g = play(g, use(trap));
  expect(g.actor).toBe(1);
  expect(play(g, "effect:decline").players[0].shards).toBe(8);
  g = play(g, "effect:discover");
  expect(projectGame(g, 0).delve).toBeNull();
  g = play(g, "trigger");
  expect(g.players[0].shards).toBe(6);
  g = play(g, "take");
  expect(g.players[0].scrap.map((c) => c.def)).toEqual([gate.def, trap.def]);
  expect(g.players[1].shards).toBe(2);
  expect(g.delve).toBeNull();
});

test("Secluded Noodle Bar requires its hand limit; paying its cipher returns an actual grid card", () => {
  let g = setup();
  const bar = pick(g, 0, "PRC-112", 2);
  g = play(g, use(bar));
  expect([g.players[0].shards, g.players[0].grid[2]?.exhausted]).toEqual([8, true]);
  const target = pick(g, 1, "PRC-069", 8, false);
  encounter(g, 2, "network");
  g = play(g, "confront");
  g = play(g, "take");
  expect(moves(g)).toEqual(["effect:slot:8"]);
  g = play(g, "effect:slot:8");
  expect(g.players[1].council.map((c) => c.id)).toContain(target.id);
  expect(g.players[0].scrap.map((c) => c.id)).toContain(bar.id);
});

test("Flooding's delve bonus is lost on unforge while a Crawler preserves cached shards across reforging", () => {
  let g = setup("instant");
  g.delve = newDelve(1, "council");
  g.nextWindow = "approach";
  const flood = pick(g, 0, "PRC-055", 1, false);
  const recalibrate = pick(g, 0, "PRC-144", "council");
  g = play(g, `forge:${flood.id}`);
  g = play(g, use(flood));
  expect(effectiveBarrier(g, 0, g.players[0].grid[1]!)).toBe(3);
  while (g.reactions.length) g = play(g, "passReaction");
  g = play(g, use(recalibrate));
  g = play(g, "effect:slot:1");
  g = play(g, `forge:${flood.id}`);
  while (g.reactions.length) g = play(g, "passReaction");
  expect(effectiveBarrier(g, 0, g.players[0].grid[1]!)).toBe(1);
  const crawler = pick(g, 0, "PRC-090", 8, false);
  crawler.tokens = 1;
  g = play(g, `forge:${crawler.id}`);
  g = play(g, use(crawler));
  expect(g.players[0].grid[8]?.tokens).toBe(3);
  while (g.reactions.length) g = play(g, "passReaction");
  g.delve = null;
  g.phase = "refresh";
  g.players[0].council.push(...g.players[0].network.splice(0, 5));
  g = play(g, `archive:${g.players[0].council[0].id}`);
  while (g.actor !== 0 && g.reactions.length) g = play(g, "passReaction");
  g = play(g, use(crawler, 1));
  expect(g.players[0].grid[8]?.tokens).toBe(2);
});

test("Barbican Gate offers the engaging player the choice of exhaustion or two defender shards", () => {
  let g = setup();
  pick(g, 0, "PRC-033", 3);
  const target = pick(g, 1, "PRC-069", 4);
  encounter(g, 3, "archives");
  g = play(g, "confront");
  g = play(g, "trigger");
  expect(g.actor).toBe(1);
  const decline = play(g, "effect:decline");
  expect(decline.players[0].shards).toBe(7);
  g = play(g, "effect:slot:4");
  expect(g.players[1].grid[4]?.id).toBe(target.id);
  expect(g.players[1].grid[4]?.exhausted).toBe(true);
  expect(g.players[0].shards).toBe(5);
});

test("breach reactions match their district and can share a window without repeating a source", () => {
  let g = setup();
  const cole = pick(g, 0, "PRC-013", 0);
  const tip = pick(g, 0, "PRC-154", "council");
  const flavor = pick(g, 0, "PRC-135", "council");
  pick(g, 1, "PRC-112", "council");
  g.delve = newDelve(0, "archives");
  g.delve.row = 3;
  g.phase = "heat";
  g = play(g, "skipHeat");
  if (g.actor === 1) g = play(g, "passReaction");
  const bottom = g.players[1].network.slice(-2).map((c) => c.id);
  expect(moves(g)).not.toContain(use(flavor));
  g = play(g, use(cole));
  expect(g.players[1].archives.map((c) => c.id)).toEqual(bottom.reverse());
  expect(moves(g)).not.toContain(use(cole));
  const abnus = g.players[0].seeker;
  const originalTop = g.players[0].network[0].id;
  g = play(g, use(abnus));
  expect(g.players[1].council).toHaveLength(0);
  expect(g.players[0].archives[0].id).toBe(originalTop);
  g = play(g, use(tip));
  expect(g.players[1].heat).toBe(1);
  expect(g.players[0].shards).toBe(4);
  g = setup("heat", "PRC-008");
  const jayko = g.players[0].seeker;
  const bold = pick(g, 0, "PRC-135", "council");
  g.delve = newDelve(0, "network");
  g.delve.row = 3;
  g = play(g, "skipHeat");
  if (g.actor === 1) g = play(g, "passReaction");
  g = play(g, use(jayko));
  g = play(g, use(bold));
  expect([g.players[0].shards, g.players[0].heat, g.players[0].council.length]).toEqual([10, 1, 1]);
});

test("Cole and Ulin ciphers restrict grid payments to the printed zone and require an unexhausted card", () => {
  for (const [agent, eligible, wrong] of [
    ["PRC-013", 6, 7],
    ["PRC-019", 1, 4],
  ] as const) {
    let g = setup();
    pick(g, 0, agent, 0, false);
    pick(g, 1, "PRC-034", wrong, false);
    const cost = pick(g, 1, "PRC-047", eligible, false);
    cost.exhausted = true;
    encounter(g, 0, "archives");
    g = play(g, "discover");
    expect(moves(g)).not.toContain("take");
    g.players[1].grid[eligible]!.exhausted = false;
    g = play(g, "take");
    expect(moves(g)).toEqual([`effect:slot:${eligible}`]);
    g = play(g, `effect:slot:${eligible}`);
    expect(g.players[1].score[0].def).toBe(agent);
    expect(g.players[1].grid[eligible]?.exhausted).toBe(true);
  }
  let g = setup();
  pick(g, 0, "PRC-016", 2, false);
  encounter(g, 2, "network");
  g = play(g, "discover");
  g = play(g, "take");
  expect(g.players[1].seeker.exhausted).toBe(true);
  expect(g.players[1].score[0].def).toBe("PRC-016");
});

test("Cooling Off can draw at zero heat or lose heat with an empty Network", () => {
  let g = setup();
  const cooling = pick(g, 0, "PRC-143", "council");
  g.players[0].heat = 1;
  g.players[0].network = [];
  const before = g.players[1].network.length;
  g = play(g, use(cooling));
  expect(moves(g)).toEqual(["effect:player:0", "effect:player:1"]);
  const drawOnly = play(g, "effect:player:1");
  expect(drawOnly.players[1].heat).toBe(0);
  expect(drawOnly.players[1].network.length).toBe(before - 1);
  const loseOnly = play(g, "effect:player:0");
  expect(loseOnly.players[0].heat).toBe(0);
  expect(loseOnly.players[0].council).toHaveLength(0);
});

// Retail Prime Collective. These cards are outside the print-and-play lists.
test("pp14,17,22 · Calling in Favors needs two actions, spends both and hands off action priority", () => {
  const poor = HubworldTestEngine.create({ actions: 1, council: ["Calling in Favors"] }).playerOne;
  expect(() => poor.use("Calling in Favors")).toThrow();
  expect(poor.board.council).toHaveLength(1);
  const game = HubworldTestEngine.create({
    actions: 2,
    council: ["Calling in Favors"],
    network: ["Cooling Off"],
  });
  game.playerOne.use("Calling in Favors");
  expect(game.playerOne.board).toMatchObject({ actions: 0, shards: 9, networkCount: 0 });
  expect(game.playerOne.board.council[0].definition?.id).toBe("PRC-143");
  expect(game.playerOne.board.scrap[0].definition?.id).toBe("PRC-147");
  game.passWindow();
  expect(game.playerTwo.view).toMatchObject({ phase: "action", actor: 1 });
  game.playerTwo.gainShard();
});

test("p22 · Calling in Favors still gains shards without cards to draw", () => {
  const p = HubworldTestEngine.create({ council: ["Calling in Favors"], network: [] }).playerOne;
  p.use("Calling in Favors");
  expect(p.board).toMatchObject({ actions: 1, shards: 9 });
  expect(p.view.winner).toBeNull();
});

test("p14 · Auxiliary Cortex Inlet gives its controller an action that can be spent before refresh", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1, actions: 1 },
    { actions: 0, grid: { 0: { card: "Auxiliary Cortex Inlet", forged: true } } },
  );
  game.playerOne.delve("archives");
  game.passWindow();
  game.playerOne.choose("confront");
  passReactions(game);
  game.playerTwo.triggerUnopposed();
  expect(game.playerTwo.board.actions).toBe(1);
  game.playerOne.choose("retreat");
  game.passWindow();
  expect(game.playerTwo.view).toMatchObject({ round: 1, actor: 1 });
  game.playerTwo.gainShard();
  expect(game.playerTwo.board).toMatchObject({ shards: 6, actions: 0 });
});

test("p22 · Auxiliary Cortex Inlet grants two actions when discovered only in its grid", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1 },
    { grid: { 0: { card: "Auxiliary Cortex Inlet" } } },
  );
  game.playerOne.delve("archives");
  game.passWindow();
  game.playerOne.choose("discover");
  passReactions(game);
  game.playerTwo.triggerUnopposed();
  expect(game.playerTwo.board.actions).toBe(5);
  const offGrid = HubworldTestEngine.create(
    { actionsTaken: 1 },
    { network: ["Auxiliary Cortex Inlet"], heat: 1 },
  );
  approachDistrict(offGrid, "network");
  offGrid.passWindow();
  offGrid.playerOne.choose("skipHeat");
  expect(offGrid.playerOne.view.phase).toBe("scrap");
  expect(offGrid.playerTwo.board.actions).toBe(3);
});

test("p19 · Terminus Dispatcher ends an active delve before the breach and archives itself", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1, council: ["Bold New Flavor"] },
    { grid: { 1: { card: "Terminus Dispatcher", forged: true } }, archives: [], heat: 1 },
    { phase: "instant" },
  );
  game.playerOne.pass();
  expect(() => game.playerTwo.use("Terminus Dispatcher")).toThrow();
  game.playerTwo.pass();
  approachDistrict(game, "network");
  game.playerTwo.use("Terminus Dispatcher");
  expect(game.playerOne.view.delve).toBeNull();
  expect(game.playerTwo.board.grid[1]).toBeNull();
  expect(game.playerTwo.board.archives[0].definition?.id).toBe("PRC-086");
  expect(() => game.playerOne.use("Bold New Flavor")).toThrow();
  game.passWindow();
  expect(game.playerTwo.view).toMatchObject({ phase: "action", actor: 1 });
});

test("p23 · Orobo Pickpocket steals on discovery only when the opponent can lose a shard", () => {
  for (const shards of [0, 1]) {
    const game = HubworldTestEngine.create(
      { actionsTaken: 1, shards },
      { grid: { 2: { card: "Orobo Pickpocket" } } },
    );
    game.playerOne.delve("network");
    game.passWindow();
    game.playerOne.choose("discover");
    passReactions(game);
    if (shards) game.playerTwo.triggerUnopposed();
    else expect(() => game.playerTwo.triggerUnopposed()).toThrow();
    expect(game.playerOne.board.shards).toBe(0);
    expect(game.playerTwo.board.shards).toBe(5 + shards);
    expect(game.playerOne.view.phase).toBe("scrap");
  }
});

test("p23 · Bump & Lift needs an actual card under approach and fewer shards", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1, shards: 6 },
    { shards: 5, council: ["Bump & Lift", "Bump & Lift"], grid: { 5: { card: "Barbican Gate" } } },
  );
  game.playerOne.delve("network");
  const [first, second] = game.playerTwo.board.council;
  expect(() => game.playerTwo.use(first)).toThrow();
  game.passWindow();
  passReactions(game);
  game.playerOne.choose("continue");
  game.playerTwo.use(first);
  expect(game.playerOne.board.shards).toBe(5);
  expect(game.playerTwo.board.shards).toBe(6);
  expect(() => game.playerTwo.use(second)).toThrow();
});

test("p23 · Passing the Buck exhausts only a ready Council path card and transfers one heat", () => {
  const game = HubworldTestEngine.create({
    actionsTaken: 1,
    heat: 1,
    council: ["Passing the Buck"],
    grid: {
      0: { card: "Barbican Gate" },
      1: { card: "Silent Interrogator" },
      4: { card: "Barbican Gate", exhausted: true },
    },
  });
  approachDistrict(game, "network");
  game.playerTwo.pass();
  game.playerOne.use("Passing the Buck");
  expect(game.playerOne.view.moves.map((move) => move.slot)).toEqual([1]);
  expect(() => game.playerOne.chooseSlot(4)).toThrow();
  game.playerOne.chooseSlot(1);
  expect(game.playerOne.board.grid[1]?.exhausted).toBe(true);
  expect(game.playerOne.board).toMatchObject({ heat: 0, shards: 3 });
  expect(game.playerTwo.board.heat).toBe(1);
  expect(game.playerTwo.view.players[0].grid[1]?.definition).toBeNull();
});

test("pp21–23 · passing heat needs heat in the owner's pool even with a ready card", () => {
  const game = HubworldTestEngine.create({
    actionsTaken: 1,
    heat: 0,
    council: ["Passing the Buck"],
    grid: { 1: { card: "Barbican Gate" } },
  });
  approachDistrict(game, "network");
  game.playerTwo.pass();
  expect(() => game.playerOne.use("Passing the Buck")).toThrow();
  expect(game.playerOne.board.shards).toBe(5);
});

test("pp21–23 · Smash & Grab steals up to two shards only at a Council breach and rechecks the pool", () => {
  for (const district of ["network", "council"] as const) {
    const game = HubworldTestEngine.create(
      { actionsTaken: 1, council: ["Smash & Grab", "Smash & Grab"] },
      { shards: 1 },
    );
    approachDistrict(game, district);
    game.passWindow();
    game.playerOne.choose("skipHeat");
    if (district === "council") {
      expect(game.playerOne.view.prompt).toContain("beginning a district discovery");
      game.passWindow();
    }
    game.playerTwo.pass();
    const [first, second] = game.playerOne.board.council;
    if (district === "council") {
      game.playerOne.use(first);
      expect(game.playerOne.board.shards).toBe(6);
      expect(game.playerTwo.board.shards).toBe(0);
    }
    expect(() => game.playerOne.use(second)).toThrow();
  }
});

test("p21 · Data Pin Ripper exhausts to steal a shard as a Network breach completes", () => {
  const game = HubworldTestEngine.create({
    actionsTaken: 1,
    grid: { 0: { card: "Data Pin Ripper", forged: true } },
  });
  approachDistrict(game, "network");
  game.passWindow();
  game.playerOne.choose("skipHeat");
  game.playerTwo.pass();
  game.playerOne.use("Data Pin Ripper");
  expect(game.playerOne.board.grid[0]?.exhausted).toBe(true);
  expect(game.playerTwo.board.shards).toBe(4);
  expect(() => game.playerOne.use("Data Pin Ripper")).toThrow();
});

test("p18 · Flustering Muckraker can add heat only on approach to the opposing Network", () => {
  const game = HubworldTestEngine.create({
    actionsTaken: 1,
    grid: { 1: { card: "Flustering Muckraker", forged: true } },
  });
  game.playerOne.delve("network");
  game.playerTwo.pass();
  expect(() => game.playerOne.use("Flustering Muckraker")).toThrow();
  for (let i = 0; i < 3; i++) {
    game.passWindow();
    passReactions(game);
    game.playerOne.choose("continue");
  }
  game.playerTwo.pass();
  game.playerOne.use("Flustering Muckraker");
  expect(game.playerOne.board.grid[1]?.exhausted).toBe(true);
  expect(game.playerTwo.board.heat).toBe(1);
});

for (const accept of [true, false]) {
  test(
    "p22 · the defender can " + (accept ? "accept" : "decline") + " a refund after a paid scrap",
    () => {
      const game = HubworldTestEngine.create(
        { actionsTaken: 1 },
        { grid: { 0: { card: "Flustering Muckraker", forged: true } } },
      );
      game.playerOne.delve("archives");
      game.passWindow();
      game.playerOne.choose("confront");
      passReactions(game);
      game.playerOne.choose("take");
      expect(game.playerOne.board.shards).toBe(2);
      expect(game.playerTwo.view).toMatchObject({ actor: 1, effect: "refund" });
      expect(() => game.playerOne.choose("effect:refund")).toThrow();
      game.playerTwo.choose(accept ? "effect:refund" : "effect:decline");
      expect(game.playerTwo.board.shards).toBe(accept ? 6 : 5);
      expect(game.playerTwo.board.scrap[0].definition?.id).toBe("PRC-096");
      passReactions(game);
      expect(game.playerOne.view.phase).toBe("passSlot");
    },
  );
}

test("p22 · an Archives scrap ignores the cost and never offers Refund", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1, shards: 0 },
    { archives: ["Data Pin Ripper"], heat: 1 },
  );
  approachDistrict(game, "archives");
  game.passWindow();
  game.playerOne.choose("skipHeat").choose("take");
  expect(game.playerTwo.board.scrap[0].definition?.id).toBe("PRC-114");
  expect(game.playerTwo.board.shards).toBe(5);
  expect(() => game.playerTwo.choose("effect:refund")).toThrow();
});

test("p18 · Marauder’s Market exhausts once for both icons in the back row, even with no draw available", () => {
  for (const network of [[], ["Barbican Gate"]]) {
    const game = HubworldTestEngine.create(
      {
        shards: 0,
        council: [],
        network,
        grid: { 6: { card: "PRC-116", forged: true }, 1: { card: "PRC-116", forged: true } },
      },
      {},
      { phase: "instant" },
    );
    const p = game.playerOne;
    p.collect(p.board.grid[6]!);
    expect(p.board).toMatchObject({ shards: 1, networkCount: 0 });
    expect(p.board.council).toHaveLength(network.length);
    expect(p.board.grid[6]?.exhausted).toBe(true);
    expect(() => p.collect(p.board.grid[6]!)).toThrow();
    expect(() => p.collect(p.board.grid[1]!)).toThrow();
    expect(p.board.grid[1]?.exhausted).toBe(false);
  }
});

test("p22 · Geel improves other barriers, never its own, and its discovery only pays in the grid", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1 },
    {
      grid: {
        0: { card: "PRC-017" },
        1: { card: "PRC-017", forged: true },
        3: { card: "Barbican Gate", forged: true },
      },
    },
  );
  expect(game.playerTwo.board.grid[1]?.barrierCost).toBe(2);
  expect(game.playerTwo.board.grid[3]?.barrierCost).toBe(2);
  game.playerOne.delve("archives");
  game.passWindow();
  game.playerOne.choose("discover");
  passReactions(game);
  game.playerTwo.triggerUnopposed();
  expect(game.playerTwo.board.shards).toBe(9);
  const breach = HubworldTestEngine.create({ actionsTaken: 1 }, { network: ["PRC-017"], heat: 1 });
  approachDistrict(breach, "network");
  breach.passWindow();
  breach.playerOne.choose("skipHeat");
  expect(breach.playerOne.view.phase).toBe("scrap");
});

test("pp21–23 · Linza Ree steals on any completed breach and separately on discovery", () => {
  const game = HubworldTestEngine.create(
    { actionsTaken: 1, grid: { 0: { card: "Linza Ree", forged: true } } },
    { network: ["Linza Ree"], heat: 1 },
  );
  approachDistrict(game, "network");
  game.passWindow();
  game.playerOne.choose("skipHeat");
  game.playerTwo.triggerUnopposed();
  expect(game.playerOne.board.shards).toBe(4);
  game.playerOne.choose("leave");
  game.playerTwo.pass();
  game.playerOne.use("Linza Ree");
  expect(game.playerOne.board.grid[0]?.exhausted).toBe(true);
  expect(game.playerOne.board.shards).toBe(5);
  expect(game.playerTwo.board.shards).toBe(5);
});
