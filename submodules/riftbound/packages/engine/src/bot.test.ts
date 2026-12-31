import { describe, expect, it } from "vitest";
import { decideRiftboundExpert } from "./bot.ts";
import { applyAction } from "./reducer.ts";
import { RiftboundTestEngine } from "./test-engine.ts";

const recruit = "ogn-219-298";
const rune = "ogn-214-298";

describe("Riftbound expert oracle", () => {
  it("is deterministic, bounded, legal and does not mutate authoritative state", () => {
    const game = new RiftboundTestEngine({ p1: { board: [{ cardId: recruit }] } });
    const state = game.state;
    const before = structuredClone(state);
    const decision = decideRiftboundExpert(state, { maxNodes: 128 });
    expect(decision).toEqual(decideRiftboundExpert(state, { maxNodes: 128 }));
    expect(decision.nodes).toBeLessThanOrEqual(128);
    expect(applyAction(state, "p1", decision.action).ok).toBe(true);
    expect(state).toEqual(before);
  });

  it.each([1, 4])("takes the final point with beam width %i", (beamWidth) => {
    const game = new RiftboundTestEngine({
      p1: { points: 6, board: [{ cardId: recruit }, { cardId: recruit }] },
    });
    game.playerOne.move([game.ids("p1", recruit, "board")[0]], "battlefield:0");
    expect(game.settle({ showdown: true })).toEqual({ reason: "idle" });
    const state = game.state;
    expect(state.players.p1.points).toBe(7);
    const decision = decideRiftboundExpert(state, { beamWidth });
    expect(decision.action).toMatchObject({ type: "move", destination: "battlefield:1" });
    let current = applyAction(state, "p1", decision.action).state;
    for (let i = 0; i < 8 && !current.winner; i++) {
      const result = applyAction(current, current.prompt?.player ?? current.priority, {
        type: "pass",
      });
      expect(result.ok).toBe(true);
      current = result.state;
    }
    expect(current.winner).toBe("p1");
  });

  it("develops a unit through separate rune payments", () => {
    const game = new RiftboundTestEngine({
      p1: {
        hand: [recruit],
        board: Array.from({ length: 4 }, () => ({ cardId: rune })),
      },
    });
    let state = game.state;
    for (let i = 0; i < 6 && state.players.p1.hand.length; i++) {
      const decision = decideRiftboundExpert(state);
      expect(decision.action.type).not.toBe("endTurn");
      const result = applyAction(state, state.prompt?.player ?? state.priority, decision.action);
      expect(result.ok).toBe(true);
      state = result.state;
    }
    expect(state.players.p1.hand).toHaveLength(0);
  });

  it.each([false, true])(
    "resolves Reckless Innovator's optional draw with Chaos available: %s",
    (payable) => {
      const innovator = "rad-105-167";
      const chaosRune = "ogn-166-298";
      const calmRune = "ogn-042-298";
      const game = new RiftboundTestEngine({
        p1: {
          board: [
            { cardId: innovator },
            ...Array.from({ length: 5 }, (_, i) => ({
              cardId: payable && i === 4 ? chaosRune : calmRune,
              ready: i === 0,
            })),
          ],
        },
      });
      game.playerOne.move([game.id("p1", innovator, "board")], "battlefield:0");
      game.settle();
      if (!payable)
        expect(decideRiftboundExpert(game.state, { maxNodes: 40 }).action).toMatchObject({
          type: "chooseTargets",
          modes: [0],
        });
      game.playerOne.chooseTargets([], { modes: [1] });
      game.settle();
      if (payable) game.playerOne.power(chaosRune, 1);
      expect(game.state.prompt).toMatchObject({ type: "effectPayment", player: "p1" });

      const decision = decideRiftboundExpert(game.state, { maxNodes: 40 });
      expect(decision.nodes).toBeLessThanOrEqual(40);
      expect(decision.action).toEqual({ type: "payEffect", pay: payable });
      game.act("p1", decision.action);
      expect(game.state.prompt).toBeUndefined();
      expect(game.playerOne.state.hand).toHaveLength(payable ? 1 : 0);
      expect(game.ids("p1", calmRune, "board")).toHaveLength(payable ? 4 : 5);
    },
  );

  it("rejects invalid limits and finished games", () => {
    const state = new RiftboundTestEngine().state;
    expect(() => decideRiftboundExpert(state, { maxNodes: NaN })).toThrow();
    expect(() => decideRiftboundExpert({ ...state, winner: "p1" })).toThrow();
  });
});

describe("expert tactical decisions", () => {
  it("keeps its army out of a losing attack", () => {
    const game = new RiftboundTestEngine({
      p1: { board: [{ cardId: "ogn-210-298" }] },
      p2: { board: [{ cardId: recruit, location: "battlefield:0" }] },
    });
    const decision = decideRiftboundExpert(game.state);
    expect(decision.action).toMatchObject({ type: "move", destination: "battlefield:1" });
  });

  it("does not end the turn into a rival's winning hold when it can contest", () => {
    const game = new RiftboundTestEngine({
      p1: { board: [{ cardId: recruit }] },
      p2: { points: 7, board: [{ cardId: "ogn-210-298", location: "battlefield:0" }] },
    });
    const decision = decideRiftboundExpert(game.state);
    expect(decision.action).toMatchObject({ type: "move", destination: "battlefield:0" });
  });
});

it("checks opponent continuations while keeping player projections private", async () => {
  const { projectGame } = await import("./view.ts");
  const game = new RiftboundTestEngine({
    p1: { board: [{ cardId: recruit }] },
    p2: { hand: ["ogn-058-298"], board: [{ cardId: rune }, { cardId: rune }] },
  });
  const state = game.state;
  const view = projectGame(state, "p1");
  const result = decideRiftboundExpert(state);
  expect(result.opponentNodes).toBeGreaterThan(0);
  expect(projectGame(state, "p1")).toEqual(view);
  const hiddenId = state.players.p2.hand[0];
  expect(JSON.stringify(view)).not.toContain(hiddenId);
});

it("validates the published tournament main decks against the official executable catalog", async () => {
  const { tournamentDecks } = await import("../tools/bot-decks.ts");
  const { deckIssues } = await import("./setup.ts");
  for (const deck of Object.values(tournamentDecks)) {
    expect(deck.main).toHaveLength(39);
    expect(deckIssues(deck)).toEqual([]);
  }
});

it("assigns lethal combat damage to the more valuable unit", () => {
  const game = new RiftboundTestEngine({
    p1: { board: [{ cardId: recruit }] },
    p2: {
      board: [
        { cardId: "ogn-210-298", location: "battlefield:0" },
        { cardId: recruit, location: "battlefield:0" },
      ],
    },
  });
  const valuable = game.playerTwo.card(recruit, "board").id;
  game.playerOne.move([recruit], "battlefield:0");
  const stopped = game.settle({ showdown: true });
  expect(stopped.reason).toBe("prompt");
  expect(game.state.prompt?.type).toBe("damage");
  const decision = decideRiftboundExpert(game.state);
  expect(decision.action).toMatchObject({
    type: "assignDamage",
    order: [valuable, expect.any(String)],
  });
});

it("preserves Body runes in the published Master Yi second-seat regression", async () => {
  const { createGame } = await import("./setup.ts");
  const { suggestedActions } = await import("./actions.ts");
  const { tournamentDecks } = await import("../tools/bot-decks.ts");
  const deck = tournamentDecks["ekpilot-master-yi"];
  let state = createGame({ players: [deck, deck], seed: 119, firstPlayer: "p1" });
  state = applyAction(state, "p1", { type: "mulligan", cards: [] }).state;
  const replace = state.players.p2.hand.filter((id) =>
    ["ogn-058-298", "ogn-156-298"].includes(state.cards[id].cardId),
  );
  expect(replace).toHaveLength(2);
  state = applyAction(state, "p2", { type: "mulligan", cards: replace }).state;
  for (let step = 0; state.turnPlayer === "p1" && step < 20; step++) {
    const action = suggestedActions(state, state.priority).next().value;
    if (!action) throw new Error("Missing opening action");
    const result = applyAction(state, state.priority, action);
    expect(result.ok).toBe(true);
    state = result.state;
  }
  expect(state.turnPlayer).toBe("p2");
  for (let i = 0; i < 3; i++) {
    const action = Object.values(state.cards).find(
      (card) =>
        card.controller === "p2" &&
        card.zone === "board" &&
        card.ready &&
        card.cardId === "ogn-126-298",
    );
    if (!action) throw new Error("Missing Body rune");
    state = applyAction(state, "p2", { type: "rune", card: action.id, mode: "energy" }).state;
  }
  expect(state.players.p2.energy).toBe(3);
  expect(decideRiftboundExpert(state).action.type).toBe("play");
});

it("still recycles the correct domain to pay for removal", () => {
  const game = new RiftboundTestEngine({
    p1: {
      hand: ["unl-186-219"],
      board: Array.from({ length: 5 }, () => ({ cardId: "ogn-007-298" })),
    },
    p2: { points: 7, board: [{ cardId: recruit, location: "battlefield:0" }] },
  });
  game.playerOne.energy(5);
  const decision = decideRiftboundExpert(game.state);
  expect(decision.action).toMatchObject({ type: "rune", mode: "power" });
});

it("keeps all three runes when Stranger can choose an empty battlefield", () => {
  const stranger = "rad-107-167";
  const game = new RiftboundTestEngine(
    {
      p1: {
        legend: "unl-193-219",
        hand: [stranger],
        board: [{ cardId: "ogn-166-298" }, { cardId: "ogn-042-298" }, { cardId: "ogn-166-298" }],
      },
      p2: { board: [{ cardId: "unl-150-219", ready: false }] },
    },
    ["ogn-288-298", "ogn-288-298"],
  );
  game.playerOne.energy(2).play(stranger);
  game.settle();
  expect(game.state.prompt?.type).toBe("targets");
  const decision = decideRiftboundExpert(game.state, { maxNodes: 40 });
  expect(decision.nodes).toBeLessThanOrEqual(40);
  expect(decision.action).toMatchObject({
    type: "chooseTargets",
    targets: [expect.any(Array), []],
  });
  game.playerOne.act(decision.action);
  game.settle();
  expect(game.state.prompt).toBeUndefined();
  expect(game.ids("p1", "ogn-166-298", "board")).toHaveLength(2);
  expect(game.ids("p1", "ogn-042-298", "board")).toHaveLength(1);
  expect(game.playerOne.state.power).toEqual({});
});
