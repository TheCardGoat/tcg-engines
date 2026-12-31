import { testRunes as runeIds, runeBoard } from "./test-fixtures.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { findSuggestedAction, hasSuggestedAction, RiftboundTestEngine } from "./index.ts";
import type { GameplayCard } from "@tcg/riftbound-types";

const lecturingYordle = getGameplayCard("ogn-087-298");
const legionRearguard = getGameplayCard("ogn-219-298");
const cithria = getGameplayCard("ogn-139-298");
const shakedown = getGameplayCard("ogn-033-298");
function fund(game: RiftboundTestEngine, card: GameplayCard) {
  game.playerOne.energy(card.cost.energy);
  if (card.cost.power) game.playerOne.power(runeIds[card.cost.domains[0]], card.cost.power);
}

describe("player-scoped test commands", () => {
  it("accepts named card definitions in fixtures and plays through the public reducer", () => {
    const game = new RiftboundTestEngine({
      p1: { hand: [lecturingYordle], board: runeBoard(4) },
    });
    const p1 = game.playerOne;

    expect(game.asPlayer("p1")).toBe(p1);
    expect(game.asPlayer("p2")).toBe(game.playerTwo);
    expect(p1.energy(3).play(lecturingYordle)).toBe(p1);
    expect(p1.card(lecturingYordle, "board")).toMatchObject({
      location: "p1:base",
      ready: false,
    });
    // Playing does not auto-pass the separate draw trigger.
    expect(p1.state.hand).toHaveLength(0);
    expect(game.state.chain).toHaveLength(1);
    expect(game.settle()).toEqual({ reason: "idle" });
    expect(p1.state.hand).toHaveLength(1);
  });

  it("recycles the exact exhausted rune selected by the player", () => {
    const game = new RiftboundTestEngine({ p1: { board: [{ cardId: runeIds.body }] } });
    const rune = game.playerOne.id(runeIds.body, "board");

    game.playerOne.rune(rune, "energy").rune(rune, "power");

    expect(game.playerOne.state).toMatchObject({
      energy: 1,
      power: { body: 1 },
      runeDeck: [rune],
    });
    expect(game.card(rune).zone).toBe("runeDeck");
  });

  it("does not pass priority or generate resources on behalf of a player", () => {
    const game = new RiftboundTestEngine({ p1: { hand: [lecturingYordle] } });
    const before = game.state;

    expect(() => game.playerOne.play(lecturingYordle)).toThrow(/p1 .*play.*failed:/);
    expect(() => game.playerTwo.pass()).toThrow(/p2 .*pass.*failed:.*priority=p1/);
    expect(game.state).toEqual(before);
  });

  it("does not use a definition to select one of several copies", () => {
    const game = new RiftboundTestEngine({
      p1: { board: [{ cardId: legionRearguard }, { cardId: legionRearguard }] },
    });
    const [first, second] = game.ids("p1", legionRearguard.id, "board");

    expect(() => game.playerOne.move([legionRearguard], "battlefield:0")).toThrow(
      /Ambiguous .*Use an instance ID/,
    );
    expect(game.playerOne.card(first).ready).toBe(true);
    game.playerOne.move([second], "battlefield:0");
    expect(game.card(first)).toMatchObject({ location: "p1:base", ready: true });
    expect(game.card(second)).toMatchObject({ location: "battlefield:0", ready: false });
  });

  it("resolves a hand definition without choosing matching cards from the board or deck", () => {
    const game = new RiftboundTestEngine({
      p1: { hand: [legionRearguard], board: [...runeBoard(4), { cardId: legionRearguard }] },
    });
    const handCard = game.playerOne.id(legionRearguard, "hand");
    fund(game, legionRearguard);

    game.playerOne.play(legionRearguard);

    expect(game.card(handCard).zone).toBe("board");
    expect(game.ids("p1", legionRearguard.id, "deck")).toHaveLength(20);
  });

  it("reports missing references with the player and zone", () => {
    const game = new RiftboundTestEngine();
    expect(() => game.playerTwo.id(lecturingYordle, "hand")).toThrow(
      `Missing ${lecturingYordle.id} for p2 in hand`,
    );
    expect(() => game.card("missing-instance")).toThrow("Missing card instance missing-instance");
    expect(() => game.might("missing-instance")).toThrow("Missing card instance missing-instance");
  });

  it("returns isolated card and player snapshots, including nested arrays", () => {
    const game = new RiftboundTestEngine({
      p1: { hand: [lecturingYordle], board: [{ cardId: legionRearguard }] },
    });
    const card = game.playerOne.card(legionRearguard, "board");
    const player = game.playerOne.state;
    const before = game.state;

    card.buff = 99;
    card.modifiers.push({ amount: 99 });
    player.hand.length = 0;
    player.power.body = 99;

    expect(game.state).toEqual(before);
    expect(game.playerOne.might(legionRearguard)).toBe(4);
  });

  it("finds a legal suggestion without committing it and reports a missing suggestion", () => {
    const game = new RiftboundTestEngine({ p1: { hand: [lecturingYordle] } });
    const before = game.state;

    const action = game.playerOne.findSuggestedAction((candidate) => candidate.type === "endTurn");
    expect(action).toEqual({ type: "endTurn" });
    expect(game.playerOne.hasSuggestedAction((candidate) => candidate.type === "endTurn")).toBe(
      true,
    );
    expect(game.playerOne.hasSuggestedAction((candidate) => candidate.type === "play")).toBe(false);
    expect(findSuggestedAction(before, "p1", (candidate) => candidate.type === "endTurn")).toEqual(
      action,
    );
    expect(hasSuggestedAction(before, "p1", (candidate) => candidate.type === "play")).toBe(false);
    expect(game.state).toEqual(before);
  });
});

describe("explicit chain and showdown policies", () => {
  it("stops for an opponent's choice without choosing an option", () => {
    const game = new RiftboundTestEngine({
      p1: { hand: [shakedown], board: runeBoard(4) },
      p2: { board: [{ cardId: legionRearguard }] },
    });
    const target = game.playerTwo.id(legionRearguard, "board");
    fund(game, shakedown);
    game.playerOne.play(shakedown, { targets: [[target]] });

    const result = game.settle();

    expect(result).toMatchObject({ reason: "prompt", prompt: { type: "choice", player: "p2" } });
    expect(game.card(target).zone).toBe("board");
    expect(game.playerOne.state.hand).toHaveLength(0);
    if (result.reason !== "prompt") throw new Error("Expected a choice prompt");
    result.prompt.player = "p1";
    expect(game.state.prompt?.player).toBe("p2");
    game.playerTwo.chooseOption(0);
    expect(game.playerOne.state.hand).toHaveLength(2);
  });

  it("requires an explicit policy before selecting the listed trigger order", () => {
    const game = new RiftboundTestEngine({
      p1: {
        hand: [legionRearguard],
        board: [...runeBoard(4), { cardId: cithria }, { cardId: cithria }],
      },
    });
    fund(game, legionRearguard);
    game.playerOne.play(legionRearguard);
    const before = game.state;

    expect(game.settle()).toMatchObject({ reason: "prompt", prompt: { type: "orderTriggers" } });
    expect(game.state).toEqual(before);
    expect(game.settle({ triggerOrder: "listed" })).toEqual({ reason: "idle" });
    for (const id of game.ids("p1", cithria.id, "board")) expect(game.card(id).buff).toBe(1);
  });

  it("passes showdown windows only when requested and leaves damage order to the players", () => {
    const game = new RiftboundTestEngine({
      p1: { board: [{ cardId: legionRearguard }] },
      p2: { board: [{ cardId: legionRearguard, location: "battlefield:0" }] },
    });
    const attacker = game.playerOne.id(legionRearguard, "board");
    const defender = game.playerTwo.id(legionRearguard, "board");
    game.playerOne.move([attacker], "battlefield:0");
    const before = game.state;

    expect(game.settle()).toEqual({ reason: "idle" });
    expect(game.state).toEqual(before);
    expect(game.settle({ showdown: true })).toMatchObject({
      reason: "prompt",
      prompt: { type: "damage", player: "p1" },
    });
    expect(game.card(attacker).damage).toBe(0);
    expect(game.card(defender).damage).toBe(0);
    game.playerOne.assignDamage([defender]);
    game.playerTwo.assignDamage([attacker]);
    expect(game.card(attacker).zone).toBe("trash");
    expect(game.card(defender).zone).toBe("trash");
  });

  it("reports an unfinished chain with useful context when the action limit is reached", () => {
    const game = new RiftboundTestEngine({ p1: { hand: [lecturingYordle], board: runeBoard(4) } });
    game.playerOne.energy(3).play(lecturingYordle);
    const before = game.state;

    expect(() => game.settle({ maxActions: 0 })).toThrow(
      /after 0 actions; turn=1 phase=main priority=p1 chain=1 prompt=none/,
    );
    expect(game.state).toEqual(before);
    expect(game.settle()).toEqual({ reason: "idle" });
  });

  it("does not pass after victory", () => {
    const game = new RiftboundTestEngine();
    game.playerTwo.concede();
    const before = game.state;
    expect(game.settle({ showdown: true, triggerOrder: "listed", maxActions: 0 })).toEqual({
      reason: "winner",
      winner: "p1",
    });
    expect(game.state).toEqual(before);
  });
});

describe("rejected actions and resource helper boundaries", () => {
  it("checks a rejected action's reason and preserves all state", () => {
    const game = new RiftboundTestEngine();
    const before = game.state;
    const rejected = game.playerTwo.expectFailure({ type: "endTurn" });

    game.playerTwo.expectFailure({ type: "endTurn" }, rejected.error);
    game.playerTwo.expectFailure({ type: "endTurn" }, /.+/);
    const reusablePattern = /.+/g;
    game.playerTwo.expectFailure({ type: "endTurn" }, reusablePattern);
    game.playerTwo.expectFailure({ type: "endTurn" }, reusablePattern);
    expect(reusablePattern.lastIndex).toBe(0);
    expect(() => game.playerTwo.expectFailure({ type: "endTurn" }, "incorrect reason")).toThrow(
      /Expected error incorrect reason/,
    );
    expect(() => game.playerTwo.expectFailure({ type: "endTurn" }, /incorrect reason/)).toThrow(
      /Expected error/,
    );
    expect(rejected.state).toEqual(before);
    rejected.state.players.p1.deck.length = 0;
    expect(game.state).toEqual(before);
  });

  it("fails a rejection check when the command succeeds, without committing the probe", () => {
    const game = new RiftboundTestEngine();
    const before = game.state;

    expect(() => game.playerOne.expectFailure({ type: "endTurn" })).toThrow(/but it succeeded/);
    const accepted = game.attempt("p1", { type: "endTurn" });
    expect(accepted.ok).toBe(true);
    expect(accepted.state.turnPlayer).toBe("p2");
    expect(game.state).toEqual(before);
  });

  it.each([-1, 0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])(
    "rejects invalid resource count %s before using any rune",
    (count) => {
      const game = new RiftboundTestEngine({ p1: { board: runeBoard(4) } });
      const before = game.state;
      expect(() => game.playerOne.energy(count)).toThrow(/nonnegative safe integer/);
      expect(() => game.playerOne.power(runeIds.body, count)).toThrow(/nonnegative safe integer/);
      expect(game.state).toEqual(before);
    },
  );

  it("does not partially fund a request when the fixture has too few runes", () => {
    const game = new RiftboundTestEngine({ p1: { board: [{ cardId: runeIds.body }] } });
    const before = game.state;

    expect(() => game.playerOne.energy(2)).toThrow(/Fixture needs more ready runes/);
    expect(() => game.playerOne.power(runeIds.body, 2)).toThrow(/Fixture needs 2/);
    expect(game.state).toEqual(before);
    game.playerOne.energy(0).power(runeIds.body, 0);
    expect(game.state).toEqual(before);
  });
});
