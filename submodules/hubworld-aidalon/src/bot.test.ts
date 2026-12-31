import { expect, test } from "bun:test";
import {
  applyMove,
  botStrategies,
  chooseBotMove,
  createGame,
  projectGame,
  starterDecks,
} from "./index";
import { HubworldTestEngine } from "./testing/test-engine";
import type { Card, GameState } from "./types";

function card(def: string, id = def): Card {
  return { id, def, forged: false, exhausted: false, tokens: 0 };
}
function ready(): GameState {
  let s = createGame({ seed: 971, firstPlayer: 0 });
  for (const id of ["mulliganConfirm", "mulliganConfirm", "pass", "pass"])
    s = applyMove(s, s.actor, id);
  s.players[0].actionsTaken = 1;
  return s;
}
function decide(s: GameState) {
  return chooseBotMove(projectGame(s, s.actor))!;
}

test("mulligan decisions only set aside cards once and then confirm", () => {
  let s = createGame({ seed: 45, firstPlayer: 0 });
  s.players[0].council = [card("PRC-026"), card("PRC-016"), card("PRC-089")];
  const selections: string[] = [];
  while (s.actor === 0 && selections.length < 6) {
    const m = decide(s);
    selections.push(m.id);
    s = applyMove(s, 0, m.id);
  }
  expect(selections).toEqual(["mulligan:PRC-026", "mulligan:PRC-016", "mulliganConfirm"]);
});

test("takes a winning agent and pays the available cipher", () => {
  let s = ready();
  s.players[0].score = [card("PRC-027"), card("PRC-029")];
  s.players[1].grid[0] = card("PRC-016");
  s = applyMove(s, 0, "delve:archives");
  for (const id of ["pass", "pass", "discover"]) s = applyMove(s, s.actor, id);
  const win = decide(s);
  expect(win.id).toBe("take");
  s = applyMove(s, 0, win.id);
  expect(s.winner).toBe(0);
  expect(s.players[0].seeker.exhausted).toBe(true);
});

test("chooses another district over known moments and returns for a known affordable agent", () => {
  const s = ready();
  const them = s.players[1];
  them.heat = 2;
  s.players[0].council = [];
  s.players[0].actions = 2;
  s.players[0].shards = 7;
  them.network = [card("PRC-143"), card("PRC-144")];
  them.knownNetwork = them.network.map((c) => c.id);
  expect(decide(s).id).toBe("delve:council");
  them.network[0] = card("PRC-027");
  them.knownNetwork[0] = them.network[0].id;
  expect(decide(s).id).toBe("delve:network");
});

test("a bot cannot inspect facedown cards to choose a different path", () => {
  const s = ready();
  s.players[1].grid[1] = card("PRC-016", "secret-a");
  const a = projectGame(s, 0);
  s.players[1].grid[1] = card("PRC-047", "secret-b");
  s.players[1].council.reverse();
  s.players[1].network.reverse();
  const b = projectGame(s, 0);
  expect(a).toEqual(b);
  for (const strategy of botStrategies) {
    expect(chooseBotMove(a, strategy, () => 0.3)).toEqual(chooseBotMove(b, strategy, () => 0.3));
    expect(chooseBotMove(projectGame(s, 1), strategy)).toBeNull();
  }
});

test("does not spend its last Network cards on optional draw-only collections", () => {
  const s = ready();
  s.phase = "instant";
  s.actor = 1;
  s.players[1].network.length = 1;
  s.players[1].council = [];
  const v = projectGame(s, 1);
  expect(v.moves.some((m) => m.kind === "collect")).toBe(true);
  expect(chooseBotMove(v)?.kind).toBe("pass");
});

test("self-play completes with legal decisions and secures three agents", () => {
  let scoringWins = 0;
  for (let i = 0; i < 4; i++) {
    let s = createGame({
      seed: 201 + i,
      firstPlayer: i % 2 === 0 ? 0 : 1,
      decks: [starterDecks[i].id, starterDecks[(i + 1) % 4].id],
    });
    let turn = 0;
    for (; s.winner === null && turn < 4000; turn++) {
      const v = projectGame(s, s.actor);
      const m = chooseBotMove(v);
      expect(m).not.toBeNull();
      expect(v.moves).toContain(m!);
      s = applyMove(s, s.actor, m!.id);
    }
    expect(typeof s.winner).toBe("number");
    expect(turn).toBeLessThan(4000);
    if (typeof s.winner === "number" && s.players[s.winner].score.length >= 3) scoringWins++;
  }
  expect(scoringWins).toBeGreaterThan(0);
});

test("Warden guards its Council agent while Raider delves from the same position", () => {
  const state = ready();
  state.players[0].shards = 7;
  state.players[0].council = [card("PRC-033"), card("PRC-016")];
  const view = projectGame(state, state.actor);
  expect(chooseBotMove(view, "warden")).toMatchObject({
    kind: "stage",
    cardId: "PRC-033",
    slot: 1,
  });
  expect(chooseBotMove(view, "raider")?.kind).toBe("delve");
  expect(chooseBotMove(view)).toEqual(chooseBotMove(view, "balanced"));
});

test("keeps enough shards for a known Network agent, then generates heat to reach one more", () => {
  const s = ready();
  let state = applyMove(s, 0, "delve:network");
  while (state.phase !== "heat") {
    const v = projectGame(state, state.actor);
    const move = v.moves.find((m) => ["continue", "pass", "passReaction"].includes(m.kind))!;
    state = applyMove(state, state.actor, move.id);
  }
  const defender = state.players[1];
  defender.heat = 1;
  defender.network = [card("PRC-029"), card("PRC-016")];
  defender.knownNetwork = defender.network.map((c) => c.id);
  state.players[0].shards = 4;
  for (const strategy of botStrategies)
    expect(chooseBotMove(projectGame(state, 0), strategy)?.kind).toBe("skipHeat");

  defender.network[0] = card("PRC-143");
  defender.knownNetwork[0] = defender.network[0].id;
  state.players[0].shards = 3;
  for (const strategy of botStrategies)
    expect(chooseBotMove(projectGame(state, 0), strategy)?.kind).toBe("heat");
});

test("reserves the seeker on its last delve until the rival's Gargala has been secured", () => {
  for (const secured of [false, true]) {
    const game = HubworldTestEngine.create({
      actions: 1,
      actionsTaken: 1,
      council: [],
      score: secured ? ["PRC-016"] : [],
    });
    game.playerOne.delve("network");
    game.playerTwo.pass();
    const view = game.playerOne.view;
    expect(game.playerOne.board.actions).toBe(0);
    expect(view.moves.some((m) => m.kind === "collect")).toBe(true);
    for (const strategy of botStrategies)
      expect(chooseBotMove(view, strategy)?.kind).toBe(secured ? "collect" : "pass");
  }
});

test("printed costs stay private on a facedown slot and active cost modifiers guide the encounter", () => {
  let s = ready();
  s.players[0].grid[1] = { ...card("PRC-078"), forged: true };
  s.players[0].shards = 3;
  s.players[1].grid[2] = { ...card("PRC-016"), exhausted: true };
  s.players[1].grid[5] = { ...card("PRC-111"), forged: true };
  expect(projectGame(s, 0).players[1].grid[2]).not.toHaveProperty("scrapCost");
  s.players[1].grid[2]!.forged = true;
  s = applyMove(s, 0, "delve:network");
  for (const id of ["pass", "pass"]) s = applyMove(s, s.actor, id);
  const v = projectGame(s, 0);
  expect(v.players[1].grid[2]).toMatchObject({ barrierCost: 2, scrapCost: 2 });
  for (const strategy of botStrategies) expect(chooseBotMove(v, strategy)?.kind).toBe("avoid");
  s.players[0].shards++;
  for (const strategy of botStrategies)
    expect(chooseBotMove(projectGame(s, 0), strategy)?.kind).toBe("confront");
});

test("uses Cooling Off to empty the rival Network before refresh", () => {
  for (const strategy of botStrategies) {
    const game = HubworldTestEngine.create({ council: ["PRC-143"] }, { network: ["PRC-033"] });
    const { playerOne, playerTwo } = game;
    const ability = chooseBotMove(playerOne.view, strategy)!;
    expect(ability.cardId).toBe(playerOne.board.council[0].id);
    playerOne.choose(ability.id);
    const target = chooseBotMove(playerOne.view, strategy)!;
    expect(target.targetSeat).toBe(1);
    playerOne.choose(target.id);
    expect(playerTwo.board.networkCount).toBe(0);
  }
});

test("Raider keeps a shard engine and searches for one when its opening lacks income", () => {
  let s = createGame({ seed: 8412, firstPlayer: 0 });
  s.players[0].council = [card("PRC-034"), card("PRC-143"), card("PRC-090")];
  const decideRaider = (s: GameState) => chooseBotMove(projectGame(s, 0), "raider", () => 0)!;
  expect(decideRaider(s).id).toBe("mulliganConfirm");
  s.players[0].council.pop();
  expect(decideRaider(s).id).toBe("mulligan:PRC-143");
  s = applyMove(s, 0, decideRaider(s).id);
  expect(decideRaider(s).id).toBe("mulliganConfirm");
});

test("switches after a fruitless Network breach even if extra heat is technically affordable", () => {
  const game = HubworldTestEngine.create(
    { actions: 2, actionsTaken: 1, shards: 4, council: [] },
    { actions: 0, heat: 2, network: ["PRC-143", "PRC-144", "PRC-027"] },
  );
  const p = game.playerOne;
  p.delve("network");
  for (let row = 0; row < 3; row++) {
    game.passWindow();
    p.choose("continue");
  }
  game.passWindow();
  expect(chooseBotMove(p.view)?.kind).toBe("skipHeat");
  p.choose("skipHeat").choose("leave").choose("leave");
  game.passWindow();
  game.passWindow();
  expect(p.view.players[1].knownNetwork).toHaveLength(2);
  for (const strategy of botStrategies)
    expect(chooseBotMove(p.view, strategy)?.id).toBe("delve:council");
});

test("prefers a fresh Archives breach to a larger Network behind a barrier", () => {
  const game = HubworldTestEngine.create(
    { actions: 1, actionsTaken: 1, shards: 4, council: [] },
    {
      heat: 2,
      council: [],
      archives: ["PRC-143", "PRC-144", "PRC-027"],
      grid: { 2: { card: "Barbican Gate", forged: true } },
    },
  );
  expect(chooseBotMove(game.playerOne.view)?.id).toBe("delve:archives");
});

test("saves the shard when increasing heat cannot reveal a card", () => {
  const game = HubworldTestEngine.create({ actionsTaken: 1, shards: 4 }, { archives: [], heat: 0 });
  const p = game.playerOne;
  p.delve("archives");
  for (let row = 0; row < 3; row++) {
    game.passWindow();
    p.choose("continue");
  }
  game.passWindow();
  expect(p.view.moves.some((move) => move.kind === "heat")).toBe(true);
  for (const strategy of botStrategies)
    expect(chooseBotMove(p.view, strategy)?.kind).toBe("skipHeat");
});

test("Balanced breaks ties between fresh routes without rewarding facedown guards", () => {
  for (const grid of [undefined, { 2: { card: "Barbican Gate" } }]) {
    const game = HubworldTestEngine.create(
      { actionsTaken: 1, shards: 8, council: [] },
      { heat: 1, council: ["Cooling Off", "Bold New Flavor"], archives: [], grid },
    );
    const view = game.playerOne.view;
    const routes = [0, 0.99].map((roll) => chooseBotMove(view, "balanced", () => roll)?.id);
    expect(routes.sort()).toEqual(["delve:council", "delve:network"]);
  }
});
