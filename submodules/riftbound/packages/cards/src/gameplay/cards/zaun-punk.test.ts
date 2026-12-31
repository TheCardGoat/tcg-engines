import { describe, expect, it } from "vitest";

import { applyAction, suggestedActions } from "../../../../engine/src/index.ts";

import {
  punk,
  gold,
  gear,
  unit,
  runes,
  setup,
  settle,
  play,
  paidPlay,
  target,
} from "../testing/optional-card-costs.ts";

describe("Zaun Punk", () => {
  it("can sacrifice attached Equipment without killing its host", () => {
    const game = setup(
      { hand: [punk], board: [{ cardId: gear }, { cardId: unit }] },
      { board: [{ cardId: gold }] },
    );
    const payment = game.id("p1", gear),
      host = game.id("p1", unit);
    game.power("p1", runes.body);
    game.playerOne.activate(payment, 0, { targets: [[host]] });
    settle(game);
    expect(game.state.cards[payment].attachedTo?.id).toBe(host);
    paidPlay(game, punk, payment);
    expect(game.state.cards[payment].zone).toBe("trash");
    expect(game.state.cards[payment].attachedTo).toBeUndefined();
    expect(game.state.cards[host].zone).toBe("board");
    target(game, [game.id("p2", gold)]);
    settle(game);
    expect(game.state.cards[host].zone).toBe("board");
  });
  it("queues a sacrificed Treasure Trove's trigger along with Zaun Punk's play trigger", () => {
    const trove = "ogn-186-298";
    const game = setup(
      { hand: [punk], board: [{ cardId: trove }], runeDeck: [runes.order] },
      { board: [{ cardId: gear }] },
    );
    const payment = game.id("p1", trove),
      victim = game.id("p2", gear);
    paidPlay(game, punk, payment);
    expect(game.state.cards[payment].zone).toBe("trash");
    target(game, [victim]);
    settle(game);
    expect(game.state.players.p1.hand).toHaveLength(1);
    expect(game.state.events.filter((e) => e.type === "channel")).toHaveLength(1);
    expect(game.state.cards[victim].zone).toBe("trash");
  });

  it("kills its payment before entering and chooses a separate gear for its play trigger", () => {
    const game = setup(
      { hand: [punk], board: [{ cardId: gear, ready: false }] },
      { board: [{ cardId: gear }] },
    );
    const payment = game.id("p1", gear),
      victim = game.id("p2", gear);
    paidPlay(game, punk, payment);
    expect(game.state.cards[payment].zone).toBe("trash");
    expect(game.state.cards[victim].zone).toBe("board");
    expect(game.state.events.some((e) => e.type === "targeted" && e.card === payment)).toBe(false);
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [[payment]] });
    target(game, [victim]);
    settle(game);
    expect(game.state.cards[victim].zone).toBe("trash");
    expect(game.state.cards[game.id("p1", punk)].zone).toBe("board");
  });
  it("can play without paying, even with no friendly gear", () => {
    const game = setup({ hand: [punk] }, { board: [{ cardId: gear }] });
    paidPlay(game, punk);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
    expect(game.state.cards[game.id("p2", gear)].zone).toBe("board");
  });
  it("can pay a Gold token and kill another friendly gear", () => {
    const game = setup({ hand: [punk], board: [{ cardId: gold }, { cardId: gear }] });
    const payment = game.id("p1", gold),
      victim = game.id("p1", gear);
    paidPlay(game, punk, payment);
    expect(game.state.cards[payment].zone).toBe("removed");
    target(game, [victim]);
    settle(game);
    expect(game.state.cards[victim].zone).toBe("trash");
  });
  it("can pay a controlled gear owned by the opponent", () => {
    const game = setup(
      { hand: [punk], board: [{ cardId: gear, owner: "p2" }] },
      { board: [{ cardId: gold }] },
    );
    const payment = game.id("p1", gear);
    paidPlay(game, punk, payment);
    expect(game.state.players.p2.trash).toContain(payment);
    target(game, [game.id("p2", gold)]);
    settle(game);
    expect(game.state.cards[game.id("p2", gold)].zone).toBe("removed");
  });
  it("does not refund its payment when there are no gears left to choose", () => {
    const game = setup({ hand: [punk], board: [{ cardId: gear }] });
    const payment = game.id("p1", gear);
    paidPlay(game, punk, payment);
    expect(game.state.cards[payment].zone).toBe("trash");
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
    expect(game.state.players.p1.energy).toBe(0);
  });
  it("rejects enemy, off-board, wrong-kind, and repeated payments atomically", () => {
    const game = setup(
      { hand: [punk, gear], trash: [gear], board: [{ cardId: gear }, { cardId: unit }] },
      { board: [{ cardId: gear }] },
    );
    game.energy("p1", 3);
    const source = game.id("p1", punk),
      payment = game.id("p1", gear, "board"),
      before = game.state;
    for (const ids of [
      [game.id("p2", gear)],
      [game.id("p1", unit)],
      [game.id("p1", gear, "hand")],
      [game.id("p1", gear, "trash")],
      [payment, payment],
    ])
      game.playerOne.expectFailure({ type: "play", card: source, costs: [ids] });
    expect(game.state).toEqual(before);
  });
  it("does not kill its payment when the printed cost cannot be paid", () => {
    const game = setup({ hand: [punk], board: [{ cardId: gear }] });
    game.energy("p1", 2);
    const before = game.state;
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", punk),
      costs: [[game.id("p1", gear)]],
    });
    expect(game.state).toEqual(before);
  });
  it("keeps the kill trigger when Zaun Punk leaves in response", () => {
    const game = setup(
      { hand: [punk, "ogn-104-298"], board: [{ cardId: gear }] },
      { board: [{ cardId: gear }] },
    );
    paidPlay(game, punk, game.id("p1", gear));
    const source = game.id("p1", punk),
      victim = game.id("p2", gear);
    target(game, [victim]);
    play(game, "ogn-104-298", [[source]]);
    expect(game.state.cards[source].zone).toBe("hand");
    expect(game.state.cards[victim].zone).toBe("trash");
  });
  it("serializes payment and play-trigger finalization without killing the payment twice", () => {
    const game = setup({ hand: [punk], board: [{ cardId: gear }] }, { board: [{ cardId: gear }] });
    game.energy("p1", 3);
    const payment = game.id("p1", gear),
      source = game.id("p1", punk);
    const action = { type: "play" as const, card: source, costs: [[payment]] };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action)).toEqual(
      applyAction(game.state, "p1", action),
    );
    game.act("p1", action);
    const choose = { type: "chooseTargets" as const, targets: [[game.id("p2", gear)]] };
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", choose)).toEqual(
      applyAction(game.state, "p1", choose),
    );
    game.act("p1", choose);
    settle(game);
    expect(game.state.events.filter((e) => e.type === "killed" && e.card === payment)).toHaveLength(
      1,
    );
  });
});
