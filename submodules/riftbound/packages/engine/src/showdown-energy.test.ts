import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, projectGame, suggestedActions } from "./index.ts";
import type { PlayerFixture, PlayerId, EnergyPayment } from "./index.ts";
const scorn = "unl-197-219",
  unit = "ogn-219-298",
  retreat = "ogn-104-298",
  discipline = "ogn-058-298",
  sapphire = "ogs-014-024",
  conversion = "sfd-117-221",
  bargain = "sfd-136-221";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}, field = "ogn-278-298") {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { legend: scorn, ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    [field, "ogn-297-298"],
  );
}

function add(game: RiftboundTestEngine, player: PlayerId = "p1") {
  game.asPlayer(player).activate(game.id(player, scorn, "legend"), 0);
}
function enter(game: RiftboundTestEngine) {
  game.playerOne.move([game.id("p1", unit, "board")], "battlefield:0");
}
function start(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(cardId).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
  game.asPlayer(player).play(game.id(player, cardId, "hand"), { targets });
}

describe("Scorn of the Moon", () => {
  it("Adds immediately outside a showdown, preserving priority and exhausting the legend", () => {
    const game = setup();
    const before = game.state.priority;
    add(game);
    expect(game.playerOne.state).toMatchObject({ energy: 0, showdownEnergy: 1 });
    expect(game.state.chain).toHaveLength(0);
    expect(game.state.priority).toBe(before);
    expect(game.card(game.id("p1", scorn, "legend")).ready).toBe(false);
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
      game.playerOne.hasSuggestedAction((a) => a.type === "play" && a.card === action.card),
    ).toBe(false);
    expect(game.playerOne.state.showdownEnergy).toBe(1);
  });
  it("can pay a spell in a noncombat showdown with previously added Energy", () => {
    const game = setup({ hand: [retreat], board: [{ cardId: unit }] });
    add(game);
    enter(game);
    const target = game.id("p1", unit, "board"),
      spell = game.id("p1", retreat, "hand");
    const action = game.playerOne.findSuggestedAction(
      (a) => a.type === "play" && a.card === spell && a.targets?.[0]?.includes(target),
    );
    expect(action).toBeDefined();
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action!).ok).toBe(true);
    game.playerOne.play(spell, { targets: [[target]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).zone).toBe("hand");
    expect(game.playerOne.state.showdownEnergy).toBe(0);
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
    game.playerOne.energy(1);
    const target = game.id("p1", unit, "board");
    game.playerOne.play(game.id("p1", discipline, "hand"), { targets: [[target]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.might(target)).toBe(6);
    expect(game.playerOne.state).toMatchObject({ energy: 0, showdownEnergy: 0 });
  });
  it("retains unspent Energy after a showdown, but cannot spend it until another opens", () => {
    const game = setup({ hand: [retreat], board: [{ cardId: unit }, { cardId: unit }] });
    const [first, second] = game.ids("p1", unit, "board");
    add(game);
    game.playerOne.move([first], "battlefield:0");
    game.pass();
    game.pass();
    expect(game.state.showdown).toBeUndefined();
    expect(game.playerOne.state.showdownEnergy).toBe(1);
    const action = {
      type: "play" as const,
      card: game.id("p1", retreat, "hand"),
      targets: [[second]],
    };
    game.playerOne.expectFailure(action);
    game.playerOne.move([second], "battlefield:1");
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.showdownEnergy).toBe(0);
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
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({ type: "effectPayment", player: "p1" });
    add(game);
    game.playerOne.energy(1);
    game.playerOne.payEffect(true, { energyPayment: { showdown: 1 } });
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state).toMatchObject({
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
    game.playerOne.energy(1);
    game.playerOne.chooseTargets([], { payCost: true });
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", retreat, "hand"),
      targets: [[game.id("p1", unit, "board")]],
    });
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.showdownEnergy).toBe(1);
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
    game.settle({ triggerOrder: "listed" });
    expect(game.card(enemy).location).toBe("p2:base");
    expect(game.playerOne.state.showdownEnergy).toBe(0);
  });
  it("clears unspent Energy at the end of the turn", () => {
    const game = setup();
    add(game);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.showdownEnergy).toBe(0);
  });
  it("both seats can add resources during Beginning before the hold, channel, draw and Main pool reset", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [
            { cardId: unit, location: "battlefield:0", ready: false },
            { cardId: runes.fury },
          ],
        },
        p2: {
          board: [
            { cardId: unit, location: "battlefield:1", ready: false },
            { cardId: runes.mind, ready: false },
          ],
          hand: Array<string>(10).fill(unit),
          deck: [retreat],
          runeDeck: [runes.calm, runes.body],
        },
      },
      ["unl-212-219", "ogn-297-298"],
    );
    const defender = game.id("p1", unit, "board");
    const holder = game.id("p2", unit, "board");
    const topRunes = game.playerTwo.state.runeDeck;
    game.playerOne.endTurn();
    expect(game.state).toMatchObject({
      phase: "start",
      startPhase: "beginning",
      turnPlayer: "p2",
      priority: "p1",
    });
    expect(game.card(holder).ready).toBe(true);
    expect(game.card(defender)).toMatchObject({ ready: false, damage: 0 });
    expect(game.playerTwo.state).toMatchObject({ points: 0, runeDeck: topRunes });
    expect(game.playerTwo.state.hand).toHaveLength(10);
    for (const [player, runeId, domain] of [
      ["p1", runes.fury, "fury"],
      ["p2", runes.mind, "mind"],
    ] as const) {
      if (player === "p2") game.pass();
      const rune = game.id(player, runeId, "board");
      game.asPlayer(player).rune(rune, "energy").rune(rune, "power");
      expect(game.asPlayer(player).state).toMatchObject({ energy: 1, power: { [domain]: 1 } });
    }
    game.settle({ triggerOrder: "listed" });
    expect(game.state).toMatchObject({ phase: "main", turnPlayer: "p2", priority: "p2" });
    expect(game.card(defender)).toMatchObject({ ready: false, damage: 1 });
    expect(game.playerTwo.state.points).toBe(1);
    expect(
      game.state.events
        .filter(
          (event) => event.player === "p2" && ["hold", "channel", "draw"].includes(event.type),
        )
        .map((event) => event.type),
    ).toEqual(["hold", "channel", "channel", "draw"]);
    expect(game.playerTwo.state.hand).toHaveLength(11);
    expect(game.card(game.id("p2", retreat)).zone).toBe("hand");
    for (const rune of topRunes)
      expect(game.card(rune)).toMatchObject({ zone: "board", ready: true });
    for (const seat of [game.playerOne, game.playerTwo])
      expect(seat.state).toMatchObject({ energy: 0, power: {} });
  });
  it("clears Energy added during Beginning when Main Phase begins", () => {
    const game = setup({ board: [{ cardId: unit, location: "battlefield:0" }] }, {}, "unl-212-219");
    game.playerOne.endTurn();
    add(game);
    expect(game.playerOne.state.showdownEnergy).toBe(1);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.phase).toBe("main");
    expect(game.playerOne.state.showdownEnergy).toBe(0);
  });
});

describe("restricted Energy allocation", () => {
  function pools() {
    const game = setup({
      hand: [discipline, retreat],
      board: [{ cardId: unit }, { cardId: sapphire }],
    });
    add(game);
    game.playerOne.activate(game.id("p1", sapphire, "board"), 0);
    enter(game);
    return game;
  }
  it("defaults to spell-only Energy first, preserving showdown Energy for other payments", () => {
    const game = pools();
    game.playerOne.play(game.id("p1", discipline, "hand"), {
      targets: [[game.id("p1", unit, "board")]],
    });
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state).toMatchObject({ spellEnergy: 0, showdownEnergy: 1 });
  });
  it("lets the player explicitly combine the restricted pools", () => {
    const game = pools();
    game.playerOne.play(game.id("p1", discipline, "hand"), {
      targets: [[game.id("p1", unit, "board")]],
      energyPayment: { spell: 1, showdown: 1 },
    });
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state).toMatchObject({ spellEnergy: 1, showdownEnergy: 0 });
    expect(
      projectGame(game.state, "p2")
        .events.filter((e) => e.type === "resourcesSpent")
        .at(-1)?.payment,
    ).toEqual([
      { pool: "spell", resource: "energy", amount: 1 },
      { pool: "showdown", resource: "energy", amount: 1 },
    ]);
  });
  it("lets ordinary Energy pay instead without consuming either restricted pool", () => {
    const game = pools();
    game.playerOne.energy(2);
    game.playerOne.play(game.id("p1", discipline, "hand"), {
      targets: [[game.id("p1", unit, "board")]],
      energyPayment: {},
    });
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state).toMatchObject({ energy: 0, spellEnergy: 2, showdownEnergy: 1 });
  });
  for (const energyPayment of [
    { showdown: -1 },
    { showdown: 0.5 },
    { showdown: 2 },
    { spell: 3 },
    { showdown: 1, spell: 2 },
    { spell: NaN },
    { showdown: Infinity },
  ] satisfies EnergyPayment[])
    it(`rejects an invalid allocation atomically (${JSON.stringify(energyPayment)})`, () => {
      const game = pools(),
        before = game.state;
      game.playerOne.expectFailure({
        type: "play",
        card: game.id("p1", discipline, "hand"),
        targets: [[game.id("p1", unit, "board")]],
        energyPayment,
      });
      expect(game.state).toEqual(before);
    });
  it("supports variable Energy payments and includes the restricted amount in suggestions", () => {
    const game = setup({ board: [{ cardId: unit }, { cardId: conversion }, { cardId: sapphire }] });
    add(game);
    enter(game);
    game.playerOne.activate(game.id("p1", sapphire, "board"), 0);
    game.playerOne.activate(game.id("p1", conversion, "board"), 0);
    expect(game.state.prompt).toMatchObject({ type: "payEnergy" });
    expect(
      [...suggestedActions(game.state, "p1")]
        .filter((a) => a.type === "payEnergy")
        .map((a) => a.amount),
    ).toEqual([0, 1]);
    game.playerOne.expectFailure({ type: "payEnergy", amount: 1, energyPayment: { spell: 1 } });
    game.playerOne.payEnergy(1, { energyPayment: { showdown: 1 } });
    expect(game.playerOne.state).toMatchObject({
      showdownEnergy: 0,
      spellEnergy: 2,
      power: { universal: 1 },
    });
  });
  it("pays Repeat as part of one spell's total Energy payment", () => {
    const game = setup({ hand: ["sfd-066-221"], board: [{ cardId: unit }] });
    add(game);
    enter(game);
    game.playerOne.energy(3);
    const target = game.id("p1", unit, "board");
    game.playerOne.play(game.id("p1", "sfd-066-221", "hand"), {
      repeat: [0],
      targets: [[target], [target]],
    });
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state).toMatchObject({
      energy: 0,
      showdownEnergy: 0,
      maximumSpellEnergySpentThisTurn: 4,
    });
    expect(game.might(target)).toBe(0);
  });
});
