import { expect, it } from "vitest";
import { decideRiftboundExpert } from "./bot.ts";
import { replayGame } from "./replay.ts";
import { applyAction } from "./reducer.ts";
import { createGame, deckIssues } from "./setup.ts";
import { tournamentDecks } from "../tools/tournament-decks.ts";

// Captured from the published Yi mirror, seed 991, v1 (2048 nodes) versus
// frozen v1 shallow (48 nodes). Every fixture action is replayed by the reducer.
import { yi991Loss as loss } from "../tools/reference/yi-991-loss.ts";

// The recording predates allocation of ability timestamps from the shared ID
// counter. Keep the recorded trace intact and bind its one created token to
// the instance produced by the current engine before replaying later actions.
const prefix = replayGame(loss.config, loss.actions.slice(0, 28));
const soldiers = Object.values(prefix.cards).filter(
  (card) =>
    card.cardId === "token:sand-soldier" && card.controller === "p1" && card.zone === "board",
);
if (soldiers.length !== 1)
  throw new Error("Expected the recorded soldier to exist before action 29");
const soldierId = soldiers[0].id;
const actions = structuredClone(loss.actions);
const currentId = (id: string) => (id === "card:110" ? soldierId : id);
for (const { action } of actions) {
  if (action.type === "move") action.cards = action.cards.map(currentId);
  if (action.type === "assignDamage") action.order = action.order.map(currentId);
  if (action.type === "chooseTargets")
    action.targets = action.targets.map((group) => group.map(currentId));
}

it("reproduces the original 5–8 loss without editing game state", async () => {
  const digest = new Uint8Array(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(loss.actions))),
  );
  expect([...digest].map((byte) => byte.toString(16).padStart(2, "0")).join("")).toBe(
    loss.traceHash,
  );
  const state = replayGame(loss.config, actions);
  expect(state.winner).toBe("p2");
  expect([state.players.p1.points, state.players.p2.points]).toEqual([5, 8]);
});

it("keeps a rune when the remaining hand cannot spend its Power", () => {
  const state = replayGame(loss.config, actions.slice(0, 33));
  expect(state.players.p1.energy).toBe(0);
  expect(decideRiftboundExpert(state).action).toEqual({ type: "endTurn" });
});

it("keeps the soldier defending First Mate against the known Master Yi", () => {
  let state = replayGame(loss.config, actions.slice(0, 61));
  const turn = state.turn;
  for (let step = 0; step < 8 && state.turn === turn; step++) {
    const decision = decideRiftboundExpert(state);
    const result = applyAction(state, "p1", decision.action);
    expect(result.ok).toBe(true);
    state = result.state;
    expect(state.cards[soldierId].location).toBe("battlefield:0");
    expect(state.cards["card:16"].location).toBe("battlefield:0");
  }
  expect(state.turn).toBeGreaterThan(turn);
});

it("reinforces its own battlefield instead of feeding a soldier to Rengar", () => {
  let state = replayGame(loss.config, actions.slice(0, 89));
  const turn = state.turn;
  // A paid deployment may precede the reinforcement. Check the complete turn
  // and forbid the losing attack throughout, not just the first command.
  for (let step = 0; step < 16 && state.turn === turn; step++) {
    const decision = decideRiftboundExpert(state);
    const result = applyAction(state, state.prompt?.player ?? state.priority, decision.action);
    expect(result.ok).toBe(true);
    state = result.state;
    expect(state.cards[soldierId].zone).toBe("board");
    expect(state.cards[soldierId].location).not.toBe("battlefield:0");
  }
  expect(state.turn).toBe(turn + 1);
  expect(state.cards[soldierId].location).toBe("battlefield:1");
}, 30_000);

it("keeps enough review nodes to choose an opening play for Ornn", () => {
  let state = createGame({
    players: [tournamentDecks["budapest-ornn"]!, tournamentDecks["budapest-irelia"]!],
    firstPlayer: "p1",
    format: "standard",
    banList: "2026-11-23",
    seed: 807,
  });
  const options = { reviewSafety: true, maxNodes: 96 };
  for (let step = 0; step < 3; step++) {
    const decision = decideRiftboundExpert(state, options);
    expect(decision.nodes).toBeLessThanOrEqual(options.maxNodes);
    const result = applyAction(state, state.prompt?.player ?? state.priority, decision.action);
    if (!result.ok) throw new Error(result.error);
    state = result.state;
  }
});

it("validates tournament lists, including Azir equipment and Irelia movement", () => {
  const postBan = Object.entries(tournamentDecks).filter(([id]) => /^(manila|budapest)-/.test(id));
  expect(postBan).toHaveLength(11);
  for (const [, deck] of postBan) {
    expect(deck.sideboard).toHaveLength(10);
    expect(deckIssues(deck, true, "standard", "2026-11-23")).toEqual([]);
  }
  for (const deck of Object.values(tournamentDecks)) {
    expect(deck.main).toHaveLength(39);
    expect(deckIssues(deck)).toEqual([]);
  }
});

import { RiftboundTestEngine } from "./test-engine.ts";

it("answers a free play trigger without recycling runes", () => {
  const game = new RiftboundTestEngine({
    p1: {
      hand: ["ogn-132-298"],
      board: [
        { cardId: "ogn-219-298" },
        ...Array.from({ length: 3 }, () => ({ cardId: "ogn-126-298" })),
      ],
    },
  });
  game.playerOne.energy(3).play("ogn-132-298");
  expect(game.state.prompt?.type).toBe("targets");
  expect(decideRiftboundExpert(game.state).action.type).toBe("chooseTargets");
});

it("does not spend Punch First on an exhausted unit at base", () => {
  const game = new RiftboundTestEngine({
    p1: {
      hand: ["sfd-097-221"],
      board: [
        { cardId: "ogn-219-298", ready: false },
        { cardId: "ogn-126-298" },
        { cardId: "ogn-126-298" },
      ],
    },
  });
  game.playerOne.energy(1).power("ogn-126-298", 2);
  expect(decideRiftboundExpert(game.state).action.type).toBe("endTurn");
});

it("still uses a temporary pump to win an active combat", () => {
  const game = new RiftboundTestEngine({
    p1: {
      hand: ["sfd-097-221"],
      board: [{ cardId: "ogn-210-298" }, { cardId: "ogn-126-298" }, { cardId: "ogn-126-298" }],
    },
    p2: { board: [{ cardId: "ogn-219-298", location: "battlefield:0" }] },
  });
  game.playerOne.energy(1).power("ogn-126-298", 2).move(["ogn-210-298"], "battlefield:0");
  expect(decideRiftboundExpert(game.state).action).toMatchObject({
    type: "play",
    card: game.playerOne.card("sfd-097-221", "hand").id,
  });
});

import { yi2027Opening } from "../tools/reference/yi-2027-opening.ts";
import { ireliaV2Openings } from "../tools/reference/irelia-v2-openings.ts";

it("ends the recorded Yi opening instead of wasting Punch First on the exhausted Poro", () => {
  const state = replayGame(yi2027Opening.config, yi2027Opening.actions);
  expect(decideRiftboundExpert(state).action).toEqual({ type: "endTurn" });
});

// Initial-deck card IDs below identify the exact copies used throughout the
// immutable recordings. If initial allocation changes, rebind the complete
// trace first; changing only these assertions could test a different copy.
it("develops Tideturner in the recorded Rengar opening before recycling more runes", () => {
  const opening = ireliaV2Openings[1];
  // Timestamp allocation changed trigger IDs, but the recorded order is still
  // Rengar's legend trigger followed by Pit Rookie's own play trigger.
  const beforeOrder = replayGame(opening.config, opening.actions.slice(0, 6));
  expect(beforeOrder.prompt?.type).toBe("orderTriggers");
  const ids = ["unl-183-219", "ogn-136-298"].map((cardId) => {
    const matching = beforeOrder.triggers.filter(
      (trigger) =>
        trigger.source.cardId === cardId && trigger.controller === "p1" && trigger.abilityId === 0,
    );
    expect(matching).toHaveLength(1);
    return matching[0].id;
  });
  const currentActions = structuredClone(opening.actions);
  // These literals validate the historical recording, not current trigger IDs.
  expect(currentActions[6].action).toEqual({
    type: "orderTriggers",
    ids: ["trigger:107", "trigger:108"],
  });
  currentActions[6].action = { type: "orderTriggers", ids };
  const state = replayGame(opening.config, currentActions);
  const action = decideRiftboundExpert(state).action;
  expect(action).toMatchObject({ type: "play", card: "card:88" });
  const result = applyAction(state, "p2", action);
  expect(result.ok).toBe(true);
  expect(result.state.cards["card:88"].cardId).toBe("ogn-199-298");
  expect(result.state.cards["card:88"].zone).toBe("board");
});

it("keeps Discipline when its exhausted Tideturner cannot use the temporary Might", () => {
  const opening = ireliaV2Openings[0];
  const state = replayGame(opening.config, opening.actions);
  expect(state.cards["card:37"]).toMatchObject({ controller: "p1", ready: false });
  const decision = decideRiftboundExpert(state);
  expect(decision.action).toEqual({ type: "endTurn" });
  const result = applyAction(state, "p1", decision.action);
  expect(result.ok).toBe(true);
  expect(result.state.cards["card:15"].zone).toBe("hand");
  expect(result.state.turn).toBe(state.turn + 1);
});

it("applies the timing preference to a win found by the combat projection", () => {
  const game = new RiftboundTestEngine({ p1: { points: 7, board: [{ cardId: "ogn-219-298" }] } });
  game.playerOne.move([game.ids("p1", "ogn-219-298", "board")[0]], "battlefield:0");
  expect(game.settle({ showdown: true })).toEqual({ reason: "idle" });
  expect(game.state.players.p1.points).toBe(7);
  const decision = decideRiftboundExpert(game.state, { maxNodes: 12, depth: 1 });
  expect(applyAction(game.state, "p1", decision.action).ok).toBe(true);
  expect(decision.score).toBeGreaterThan(99000);
  expect(decision.score).toBeLessThan(100000);
});

it("develops equipment to unlock Azir's Sand Soldier instead of ending an empty opening", () => {
  const game = new RiftboundTestEngine({
    p1: {
      legend: "sfd-197-221",
      hand: ["sfd-153-221", "sfd-042-221"],
      board: [{ cardId: "ogn-042-298" }, { cardId: "ogn-042-298" }, { cardId: "ogn-214-298" }],
    },
  });
  game.playerOne.energy(0);
  let state = game.state;
  const turn = state.turn;
  for (let step = 0; step < 20 && state.turn === turn; step++) {
    if (
      Object.values(state.cards).some(
        (card) => card.cardId === "token:sand-soldier" && card.zone === "board",
      )
    )
      break;
    const decision = decideRiftboundExpert(state);
    const result = applyAction(state, state.prompt?.player ?? state.priority, decision.action);
    expect(result.ok).toBe(true);
    state = result.state;
  }
  expect(
    Object.values(state.cards).some(
      (card) =>
        card.cardId === "token:sand-soldier" && card.controller === "p1" && card.zone === "board",
    ),
  ).toBe(true);
});

it("funds Gravity Field's movement tax to stop a winning hold", () => {
  const game = new RiftboundTestEngine({
    p1: {
      board: [
        { cardId: "unl-146-219" },
        ...Array.from({ length: 3 }, () => ({ cardId: "ogn-042-298" })),
      ],
    },
    p2: {
      points: 7,
      board: [
        { cardId: "ogn-219-298", location: "battlefield:0" },
        { cardId: "rad-062-167", location: "battlefield:0" },
      ],
    },
  });
  game.playerOne.energy(0);
  const attacker = game.id("p1", "unl-146-219", "board");
  let state = game.state;
  for (let step = 0; step < 6 && state.cards[attacker].location !== "battlefield:0"; step++) {
    const decision = decideRiftboundExpert(state);
    expect(decision.action.type).not.toBe("endTurn");
    const result = applyAction(state, "p1", decision.action);
    expect(result.ok).toBe(true);
    state = result.state;
  }
  expect(state.cards[attacker].location).toBe("battlefield:0");
});

it("funds Syndra's Chaos Repeat without recycling an incompatible Calm rune", () => {
  const game = new RiftboundTestEngine({
    p1: {
      hand: ["ogn-058-298"],
      board: [
        { cardId: "unl-146-219" },
        ...Array.from({ length: 4 }, () => ({ cardId: "ogn-042-298" })),
        { cardId: "ogn-166-298" },
      ],
    },
    p2: {
      board: Array.from({ length: 4 }, () => ({
        cardId: "ogn-219-298",
        location: "battlefield:0" as const,
      })),
    },
  });
  const attacker = game.id("p1", "unl-146-219", "board");
  game.playerOne.energy(4).move([attacker], "battlefield:0");
  const chaos = game.id("p1", "ogn-166-298", "board");
  const decision = decideRiftboundExpert(game.state);
  expect(decision.action).toEqual({ type: "rune", card: chaos, mode: "power" });
  const funded = applyAction(game.state, "p1", decision.action);
  expect(funded.ok).toBe(true);
  const play = decideRiftboundExpert(funded.state).action;
  expect(play).toMatchObject({ type: "play", repeat: [0], targets: [[attacker], [attacker]] });
  expect(applyAction(funded.state, "p1", play).ok).toBe(true);
});

import { irelia458789Opening } from "../tools/reference/irelia-458789-opening.ts";

it("preserves the recorded Irelia–Yi opening prefix", async () => {
  const digest = new Uint8Array(
    await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(JSON.stringify(irelia458789Opening.actions)),
    ),
  );
  expect([...digest].map((byte) => byte.toString(16).padStart(2, "0")).join("")).toBe(
    "eaf80ef56b85d41dab2f15495e4535a6277d42a6b24332eb98d9362c666fec75",
  );
  const state = replayGame(irelia458789Opening.config, irelia458789Opening.actions);
  expect(state.turn).toBe(3);
  expect(state.players.p1.points).toBe(1);
});

it.each([40, 2048])(
  "develops Herder and conquers while keeping Discipline and all four runes at %i nodes",
  (maxNodes) => {
    const opening = irelia458789Opening;
    let state = replayGame(opening.config, opening.actions.slice(0, 12));
    const turn = state.turn;
    for (let step = 0; step < 24 && state.turn === turn; step++) {
      const decision = decideRiftboundExpert(state, { maxNodes });
      expect(decision.nodes).toBeLessThanOrEqual(maxNodes);
      const result = applyAction(state, state.prompt?.player ?? state.priority, decision.action);
      expect(result.ok).toBe(true);
      state = result.state;
    }
    expect(state.turn).toBe(turn + 1);
    expect(state.cards["card:32"]).toMatchObject({ cardId: "sfd-048-221", zone: "board" });
    expect(state.cards["card:16"]).toMatchObject({ cardId: "ogn-058-298", zone: "hand" });
    expect(state.players.p1.points).toBe(1);
    for (const id of ["card:43", "card:45", "card:46", "card:53"])
      expect(state.cards[id].zone).toBe("board");
  },
  30_000,
);

it("passes the unopposed conquest instead of spending a temporary pump", () => {
  const opening = irelia458789Opening;
  const state = replayGame(opening.config, opening.actions.slice(0, 13));
  expect(state.showdown).toBeDefined();
  expect(decideRiftboundExpert(state).action).toEqual({ type: "pass" });
});

it("declines the unused Irelia ready trigger before recycling a rune", () => {
  const opening = irelia458789Opening;
  const state = replayGame(opening.config, opening.actions.slice(0, 25));
  expect(state.prompt?.type).toBe("targets");
  expect(decideRiftboundExpert(state).action).toEqual({
    type: "chooseTargets",
    targets: [],
    payCost: false,
  });
});

import { azir524309Opening } from "../tools/reference/azir-524309-opening.ts";

it("retains the accelerated Azir plan when other plays share its first rune payment", () => {
  let state = replayGame(azir524309Opening.config, azir524309Opening.actions);
  const turn = state.turn;
  expect(state.cards["card:55"].zone).toBe("champion");
  for (let step = 0; step < 10 && state.cards["card:55"].zone !== "board"; step++) {
    const decision = decideRiftboundExpert(state);
    expect(decision.nodes).toBeLessThanOrEqual(2048);
    // Five ready runes must first supply all five Energy. Recycling a ready
    // rune for another plan makes the accelerated champion unaffordable.
    if (decision.action.type === "rune" && decision.action.mode === "power")
      expect(state.cards[decision.action.card].ready).toBe(false);
    const result = applyAction(state, state.prompt?.player ?? state.priority, decision.action);
    expect(result.ok).toBe(true);
    state = result.state;
    expect(state.turn).toBe(turn);
  }
  expect(state.cards["card:55"]).toMatchObject({ zone: "board", ready: true, location: "p2:base" });
}, 30_000);
