import { expect, it } from "vitest";
import {
  adjudicateMatch,
  applyAction,
  applyMatchAction,
  projectMatch,
  RiftboundTestEngine,
} from "./index.ts";
import type { Action, PlayerId } from "./types.ts";
import { Match } from "./match-test-helpers.ts";

function forcedLoop(turn: PlayerId) {
  const match = new Match();
  match.start();
  const game = new RiftboundTestEngine({ [turn]: { board: [{ cardId: "ogn-007-298" }] } }).state;
  game.turnPlayer = turn;
  game.priority = turn;
  match.state.game = game;
  const ruling = adjudicateMatch(match.state, { type: "confirmForcedLoop" });
  if (!ruling.ok) throw Error(ruling.error);
  match.state = ruling.state;
  return match;
}

for (const first of ["p1", "p2"] as const) {
  it(`a judge-confirmed automatic loop draws the game only after ${first} and the other seat decline in turn order`, () => {
    const match = forcedLoop(first);
    const second = first === "p1" ? "p2" : "p1";
    match.reject(second, { type: "declineLoopIntervention" }, "no pending loop decision");
    match.act(first, { type: "declineLoopIntervention" });
    expect(match.state.results).toHaveLength(0);
    match.state = JSON.parse(JSON.stringify(match.state));
    expect(projectMatch(match.state, first).forcedLoop?.responding).toBe(second);
    match.reject(first, { type: "declineLoopIntervention" }, "no pending loop decision");
    match.act(second, { type: "declineLoopIntervention" });
    expect(match.state.results).toHaveLength(1);
    expect(match.state.results[0].winner).toBeUndefined();
    expect(match.state.wins).toEqual({ p1: 0, p2: 0 });
    expect(match.state.forcedLoop).toBeUndefined();
  });
}
it("a player can intervene immediately in a forced loop with a legal action and a rejected action preserves the decision", () => {
  const match = forcedLoop("p2");
  match.reject("p2", { type: "interveneInLoop", action: { type: "pass" } }, "interrupt");
  const rune = Object.values(match.state.game!.cards).find((c) => c.cardId === "ogn-007-298")!;
  const action = { type: "rune", card: rune.id, mode: "energy" } as const;
  match.reject("p2", { type: "gameAction", action }, "loop decision");
  match.act("p2", { type: "interveneInLoop", action });
  expect(match.state.game!.cards[rune.id].ready).toBe(false);
  expect(match.state.game!.players.p2.energy).toBe(1);
  expect(match.state.forcedLoop).toBeUndefined();
  expect(match.state.results).toEqual([]);
});

it("withdrawing a forced-loop ruling restores ordinary play and prevents stale draw responses", () => {
  const match = forcedLoop("p1");
  match.act("p1", { type: "declineLoopIntervention" });
  const previous = structuredClone(match.state.game);
  const result = adjudicateMatch(match.state, { type: "withdrawForcedLoopRuling" });
  if (!result.ok) throw Error(result.error);
  match.state = result.state;
  expect(match.state.game).toEqual(previous);
  match.reject("p2", { type: "declineLoopIntervention" }, "no pending loop decision");
  match.act("p1", { type: "gameAction", action: { type: "endTurn" } });
  expect(match.state.results).toEqual([]);
});

it("the same Grim Apothecary can play and return exactly 100 times on 300 Energy", () => {
  const grim = "unl-021-219";
  const game = new RiftboundTestEngine({
    p1: { hand: [grim], board: [{ cardId: "ogn-044-298", location: "battlefield:0" }] },
  });
  const id = game.id("p1", grim, "hand");
  let state = game.state;
  state.players.p1.energy = 300;
  function act(player: PlayerId, action: Action) {
    const result = applyAction(state, player, action);
    if (!result.ok) throw Error(result.error);
    state = result.state;
  }
  const play = { type: "play", card: id, location: "battlefield:0" } as const;
  const rng = state.rng;
  for (let n = 1; n <= 100; n++) {
    act("p1", play);
    act("p1", { type: "chooseTargets", targets: [[id]] });
    expect(state.chain).toHaveLength(1);
    act(state.priority, { type: "pass" });
    act(state.priority, { type: "pass" });
    expect(state.chain).toHaveLength(0);
    expect(state.cards[id].zone).toBe("hand");
    expect(state.players.p1.energy).toBe(300 - 3 * n);
    expect(state.rng).toBe(rng);
  }
  expect(applyAction(state, "p1", play).ok).toBe(false);
});

function finiteGrimLoop() {
  const match = new Match();
  match.start();
  const fixture = new RiftboundTestEngine(
    {
      p1: { hand: ["unl-021-219"], board: [{ cardId: "ogn-044-298", location: "battlefield:0" }] },
      p2: { hand: ["ogn-169-298"] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
  const card = fixture.id("p1", "unl-021-219", "hand");
  const gust = fixture.id("p2", "ogn-169-298", "hand");
  match.state.game = fixture.state;
  match.state.game.players.p1.energy = 300;
  match.state.game.players.p2.energy = 1;
  const ruling = adjudicateMatch(match.state, {
    type: "confirmFiniteLoop",
    maintainers: ["p1"],
    steps: [
      { player: "p1", action: { type: "play", card, location: "battlefield:0" } },
      { player: "p1", action: { type: "chooseTargets", targets: [[card]] } },
      { player: "p1", action: { type: "pass" } },
      { player: "p2", action: { type: "pass" } },
    ],
  });
  if (!ruling.ok) throw Error(ruling.error);
  match.state = ruling.state;
  const id = match.state.finiteLoop!.id;
  match.reject("p2", { type: "chooseLoopCount", id }, "Wait");
  match.act("p1", { type: "chooseLoopCount", id, stop: { iterations: 100, steps: 0 } });
  return { match, id, card, gust };
}
it("accepting the announced Grim Apothecary loop executes all 100 paid iterations", () => {
  const { match, id, card } = finiteGrimLoop();
  match.act("p2", { type: "chooseLoopCount", id });
  for (let i = 0; i < 13; i++) {
    const result = applyMatchAction(match.state, "p1", { type: "advanceFiniteLoop", id });
    if (!result.ok) throw Error(result.error);
    match.state = result.state;
    if (i === 0) {
      expect(match.state.finiteLoop?.progress.iterations).toBe(8);
      match.state = JSON.parse(JSON.stringify(match.state));
    }
  }
  expect(match.state.finiteLoop).toBeUndefined();
  expect(match.state.game!.cards[card].zone).toBe("hand");
  expect(match.state.game!.players.p1.energy).toBe(0);
  expect(match.state.game!.priority).toBe("p1");
  match.reject("p1", { type: "advanceFiniteLoop", id }, "No matching");
});
it("Gust interrupts a partially completed Grim Apothecary iteration at the opponent's chosen priority window", () => {
  const { match, id, card, gust } = finiteGrimLoop();
  match.act("p2", { type: "chooseLoopCount", id, stop: { iterations: 2, steps: 3 } });
  match.act("p1", { type: "advanceFiniteLoop", id });
  expect(match.state.game!.players.p1.energy).toBe(291);
  expect(match.state.game!.cards[card].zone).toBe("board");
  expect(match.state.game!.priority).toBe("p2");
  match.reject(
    "p2",
    { type: "breakFiniteLoop", id, action: { type: "pass" } },
    "committed intervention",
  );
  match.act("p2", {
    type: "breakFiniteLoop",
    id,
    action: { type: "play", card: gust, targets: [[card]] },
  });
  expect(match.state.finiteLoop).toBeUndefined();
  expect(match.state.game!.chain).toHaveLength(2);
  for (let n = 0; n < 4; n++)
    match.act(match.state.game!.priority, { type: "gameAction", action: { type: "pass" } });
  expect(match.state.game!.cards[gust].zone).toBe("trash");
  expect(match.state.game!.cards[card].zone).toBe("hand");
  expect(match.state.game!.players.p1.energy).toBe(291);
});

it("two maintaining players choose counts in turn order and the lower count gives that player priority", () => {
  const match = new Match();
  match.start();
  const grim = "unl-021-219";
  const setup = new RiftboundTestEngine({
    p1: { hand: [grim], board: [{ cardId: "ogn-044-298", location: "battlefield:0" }] },
    p2: { hand: [grim], board: [{ cardId: "ogn-044-298", location: "battlefield:1" }] },
  });
  const a = setup.id("p1", grim, "hand"),
    b = setup.id("p2", grim, "hand");
  match.state.game = setup.state;
  for (const player of ["p1", "p2"] as const) match.state.game.players[player].energy = 30;
  const result = adjudicateMatch(match.state, {
    type: "confirmFiniteLoop",
    maintainers: ["p2", "p1"],
    steps: [
      { player: "p1", action: { type: "play", card: a, location: "battlefield:0" } },
      { player: "p1", action: { type: "chooseTargets", targets: [[a]] } },
      { player: "p1", action: { type: "pass" } },
      { player: "p2", action: { type: "play", card: b, location: "battlefield:1" } },
      { player: "p2", action: { type: "chooseTargets", targets: [[b]] } },
      { player: "p2", action: { type: "pass" } },
      { player: "p1", action: { type: "pass" } },
      { player: "p1", action: { type: "pass" } },
      { player: "p2", action: { type: "pass" } },
    ],
  });
  if (!result.ok) throw Error(result.error);
  match.state = result.state;
  const id = match.state.finiteLoop!.id;
  match.reject("p2", { type: "chooseLoopCount", id, stop: { iterations: 2, steps: 0 } }, "Wait");
  match.act("p1", { type: "chooseLoopCount", id, stop: { iterations: 6, steps: 0 } });
  match.act("p2", { type: "chooseLoopCount", id, stop: { iterations: 2, steps: 0 } });
  match.act("p1", { type: "advanceFiniteLoop", id });
  expect(match.state.finiteLoop).toBeUndefined();
  for (const player of ["p1", "p2"] as const)
    expect(match.state.game!.players[player].energy).toBe(24);
  expect(match.state.game!.cards[a].zone).toBe("hand");
  expect(match.state.game!.cards[b].zone).toBe("hand");
  expect(match.state.game!.priority).toBe("p2");
  match.act("p2", { type: "gameAction", action: { type: "pass" } });
  expect(match.state.game!.priority).toBe("p1");
});

it("an unaffordable iteration leaves the current batch unchanged and withdrawing it permits manual play", () => {
  const { match, id, card } = finiteGrimLoop();
  match.state.game!.players.p1.energy = 3;
  match.act("p2", { type: "chooseLoopCount", id });
  const before = structuredClone(match.state);
  const failed = applyMatchAction(match.state, "p1", { type: "advanceFiniteLoop", id });
  expect(failed.ok).toBe(false);
  expect(failed.state).toEqual(before);
  const cancelled = adjudicateMatch(match.state, { type: "withdrawFiniteLoop" });
  if (!cancelled.ok) throw Error(cancelled.error);
  match.state = cancelled.state;
  match.reject("p1", { type: "advanceFiniteLoop", id }, "No matching");
  match.act("p1", {
    type: "gameAction",
    action: { type: "play", card, location: "battlefield:0" },
  });
  expect(match.state.game!.players.p1.energy).toBe(0);
});
