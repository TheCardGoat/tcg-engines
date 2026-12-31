import { describe, expect, it } from "vitest";

import {
  applyAction,
  projectGame,
  might,
  hasSuggestedAction,
  findSuggestedAction,
} from "../../../../engine/src/index.ts";

import {
  scorn,
  unit,
  retreat,
  discipline,
  bargain,
  setup,
  settle,
  add,
  enter,
  start,
} from "../testing/showdown-energy.ts";

describe("Scorn of the Moon", () => {
  it("Adds immediately outside a showdown, preserving priority and exhausting the legend", () => {
    const game = setup();
    const before = game.state.priority;
    add(game);
    expect(game.state.players.p1).toMatchObject({ energy: 0, showdownEnergy: 1 });
    expect(game.state.chain).toHaveLength(0);
    expect(game.state.priority).toBe(before);
    expect(game.state.cards[game.id("p1", scorn, "legend")].ready).toBe(false);
    game.playerOne.expectFailure({
      type: "activate",
      card: game.id("p1", scorn, "legend"),
      ability: 0,
    });
    expect(projectGame(game.state, "p2").players.p1.showdownEnergy).toBe(1);
  });
  it("cannot spend that Energy outside a showdown, even on a Reaction spell", () => {
    const game = setup({ hand: [retreat], board: [{ cardId: unit }] });
    add(game);
    const action = {
      type: "play" as const,
      card: game.id("p1", retreat, "hand"),
      targets: [[game.id("p1", unit, "board")]],
    };
    game.playerOne.expectFailure(action);
    expect(
      hasSuggestedAction(game.state, "p1", (a) => a.type === "play" && a.card === action.card),
    ).toBe(false);
    expect(game.state.players.p1.showdownEnergy).toBe(1);
  });
  it("can pay a spell in a noncombat showdown with previously added Energy", () => {
    const game = setup({ hand: [retreat], board: [{ cardId: unit }] });
    add(game);
    enter(game);
    const target = game.id("p1", unit, "board"),
      spell = game.id("p1", retreat, "hand");
    const action = findSuggestedAction(
      game.state,
      "p1",
      (a) => a.type === "play" && a.card === spell && a.targets?.[0]?.includes(target),
    );
    expect(action).toBeDefined();
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action!).ok).toBe(true);
    game.playerOne.play(spell, { targets: [[target]] });
    settle(game);
    expect(game.state.cards[target].zone).toBe("hand");
    expect(game.state.players.p1.showdownEnergy).toBe(0);
  });
  it("Adds without passing Focus and combines with ordinary Energy in combat", () => {
    const game = setup(
      { hand: [discipline], board: [{ cardId: unit }] },
      { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
    );
    enter(game);
    const focus = game.state.showdown!.focus;
    add(game);
    expect(game.state.showdown!.focus).toBe(focus);
    expect(game.state.chain).toHaveLength(0);
    game.energy("p1", 1);
    const target = game.id("p1", unit, "board");
    game.playerOne.play(game.id("p1", discipline, "hand"), { targets: [[target]] });
    settle(game);
    expect(might(game.state, game.state.cards[target])).toBe(6);
    expect(game.state.players.p1).toMatchObject({ energy: 0, showdownEnergy: 0 });
  });
  it("retains unspent Energy after a showdown, but cannot spend it until another opens", () => {
    const game = setup({ hand: [retreat], board: [{ cardId: unit }, { cardId: unit }] });
    const [first, second] = game.ids("p1", unit, "board");
    add(game);
    game.playerOne.move([first], "battlefield:0");
    game.pass();
    game.pass();
    expect(game.state.showdown).toBeUndefined();
    expect(game.state.players.p1.showdownEnergy).toBe(1);
    const action = {
      type: "play" as const,
      card: game.id("p1", retreat, "hand"),
      targets: [[second]],
    };
    game.playerOne.expectFailure(action);
    game.playerOne.move([second], "battlefield:1");
    game.act("p1", action);
    settle(game);
    expect(game.state.players.p1.showdownEnergy).toBe(0);
  });
  it("does not confuse an ordinary response chain with a showdown", () => {
    const game = setup(
      { hand: [discipline] },
      { legend: scorn, hand: [retreat], board: [{ cardId: unit }] },
    );
    start(game, discipline, [[game.id("p2", unit, "board")]]);
    game.pass();
    add(game, "p2");
    game.playerTwo.expectFailure({
      type: "play",
      card: game.id("p2", retreat, "hand"),
      targets: [[game.id("p2", unit, "board")]],
    });
  });
  it("can supply a resolving cost during a showdown, including an Add during the payment prompt", () => {
    const game = setup({ hand: [discipline], board: [{ cardId: unit }] }, { hand: [bargain] });
    enter(game);
    start(game, discipline, [[game.id("p1", unit, "board")]]);
    const spell = game.id("p1", discipline, "chain");
    start(game, bargain, [[spell]], "p2");
    settle(game);
    expect(game.state.prompt).toMatchObject({ type: "effectPayment", player: "p1" });
    add(game);
    game.energy("p1", 1);
    game.playerOne.payEffect(true, { energyPayment: { showdown: 1 } });
    settle(game);
    expect(game.state.players.p1).toMatchObject({
      energy: 0,
      showdownEnergy: 0,
      cardsDrawnThisTurn: 1,
    });
  });
  it("cannot pay a Conquer ability after the showdown window has closed", () => {
    const game = setup({ hand: [retreat], board: [{ cardId: unit }] }, {}, "sfd-220-221");
    add(game);
    enter(game);
    game.pass();
    game.pass();
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
    expect(game.state.showdown?.closed).toBe(true);
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [], payCost: true });
    game.energy("p1", 1);
    game.playerOne.chooseTargets([], { payCost: true });
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", retreat, "hand"),
      targets: [[game.id("p1", unit, "board")]],
    });
    settle(game);
    expect(game.state.players.p1.showdownEnergy).toBe(1);
  });
  it("can pay a triggered attack cost while the showdown window is open", () => {
    const game = setup(
      { board: [{ cardId: "unl-137-219" }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    add(game);
    game.playerOne.move([game.id("p1", "unl-137-219", "board")], "battlefield:0");
    const enemy = game.id("p2", unit, "board");
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
    game.playerOne.chooseTargets([[enemy]], { energyPayment: { showdown: 1 } });
    settle(game);
    expect(game.state.cards[enemy].location).toBe("p2:base");
    expect(game.state.players.p1.showdownEnergy).toBe(0);
  });
  it("clears unspent Energy at the end of the turn", () => {
    const game = setup();
    add(game);
    game.playerOne.endTurn();
    settle(game);
    expect(game.state.players.p1.showdownEnergy).toBe(0);
  });
  it("clears Energy added during Beginning when Main Phase begins", () => {
    const game = setup({ board: [{ cardId: unit, location: "battlefield:0" }] }, {}, "unl-212-219");
    game.playerOne.endTurn();
    add(game);
    expect(game.state.players.p1.showdownEnergy).toBe(1);
    settle(game);
    expect(game.state.phase).toBe("main");
    expect(game.state.players.p1.showdownEnergy).toBe(0);
  });
});
