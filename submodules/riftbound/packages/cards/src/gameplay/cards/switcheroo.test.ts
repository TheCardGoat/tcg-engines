import { describe, expect, it } from "vitest";

import { might, effectiveMight } from "../../../../engine/src/index.ts";

import {
  swap,
  big,
  small,
  unit,
  blade,
  runes,
  setup,
  settle,
  fund,
  start,
  cast,
  closeCombat,
} from "../testing/swap-prevention.ts";

describe("Switcheroo", () => {
  function basic(hand = [swap]) {
    return setup({
      hand,
      board: [
        { cardId: small, location: "battlefield:0" },
        { cardId: big, location: "battlefield:0" },
      ],
    });
  }
  it("swaps current Might with fixed modifiers and expires at end of turn", () => {
    const game = basic([swap, "sfd-034-221"]),
      a = game.id("p1", small),
      b = game.id("p1", big);
    cast(game, swap, [[a], [b]]);
    expect(might(game.state, game.state.cards[a])).toBe(8);
    expect(might(game.state, game.state.cards[b])).toBe(2);
    cast(game, "sfd-034-221", [[a]]);
    expect(might(game.state, game.state.cards[a])).toBe(10);
    expect(might(game.state, game.state.cards[b])).toBe(2);
    game.playerOne.endTurn();
    settle(game);
    expect(might(game.state, game.state.cards[a])).toBe(2);
    expect(might(game.state, game.state.cards[b])).toBe(8);
  });
  it("takes both values after a Might-changing reaction resolves", () => {
    const game = basic([swap, "sfd-034-221"]),
      a = game.id("p1", small),
      b = game.id("p1", big);
    start(game, swap, [[a], [b]]);
    cast(game, "sfd-034-221", [[b]]);
    expect(might(game.state, game.state.cards[a])).toBe(10);
    expect(might(game.state, game.state.cards[b])).toBe(2);
  });
  it("rejects a repeated unit, a base unit, or units at different battlefields", () => {
    const game = setup({
      hand: [swap],
      board: [
        { cardId: small, location: "battlefield:0" },
        { cardId: big, location: "battlefield:1" },
        { cardId: unit },
      ],
    });
    fund(game, swap);
    const a = game.id("p1", small);
    for (const b of [a, game.id("p1", big), game.id("p1", unit)])
      game.playerOne.expectFailure({
        type: "play",
        card: game.id("p1", swap),
        targets: [[a], [b]],
      });
  });
  it("does not apply either half if one unit is returned in response", () => {
    const game = basic([swap, "ogn-104-298"]),
      a = game.id("p1", small),
      b = game.id("p1", big);
    start(game, swap, [[a], [b]]);
    cast(game, "ogn-104-298", [[a]]);
    expect(game.state.cards[a].zone).toBe("hand");
    expect(might(game.state, game.state.cards[b])).toBe(8);
  });
  it("uses signed effective Might for its arithmetic", () => {
    const game = setup({
      hand: [swap, "sfd-196-221"],
      board: [
        { cardId: "ogn-096-298", location: "battlefield:0" },
        { cardId: big, location: "battlefield:0" },
      ],
    });
    const a = game.id("p1", "ogn-096-298"),
      b = game.id("p1", big);
    cast(game, "sfd-196-221", [[b], [a]]);
    expect(effectiveMight(game.state, game.state.cards[a])).toBe(-1);
    cast(game, swap, [[a], [b]]);
    expect(effectiveMight(game.state, game.state.cards[a])).toBe(10);
    expect(effectiveMight(game.state, game.state.cards[b])).toBe(-1);
  });
  it("can make existing damage lethal without dealing new damage", () => {
    const game = setup({
      hand: [swap],
      board: [
        { cardId: small, location: "battlefield:0" },
        { cardId: big, location: "battlefield:0", damage: 3 },
      ],
    });
    const a = game.id("p1", small),
      b = game.id("p1", big);
    cast(game, swap, [[a], [b]]);
    expect(game.state.cards[b].zone).toBe("trash");
    expect(might(game.state, game.state.cards[a])).toBe(8);
    expect(game.state.events.some((e) => e.type === "damage")).toBe(false);
  });
  it("includes attached Equipment in the snapshot, then tracks later detachment normally", () => {
    const game = setup({
      hand: [swap, "sfd-011-221"],
      board: [
        { cardId: small, location: "battlefield:0" },
        { cardId: big, location: "battlefield:0" },
        { cardId: blade },
      ],
    });
    const a = game.id("p1", small),
      b = game.id("p1", big),
      gear = game.id("p1", blade);
    game.energy("p1", 1);
    game.power("p1", runes.body);
    game.playerOne.activate(gear, 0, { targets: [[a]] });
    settle(game);
    cast(game, swap, [[a], [b]]);
    expect(might(game.state, game.state.cards[a])).toBe(8);
    expect(might(game.state, game.state.cards[b])).toBe(4);
    cast(game, "sfd-011-221", [[a], [gear]]);
    expect(game.state.prompt?.type).toBe("choice");
    game.playerOne.chooseOption(1);
    settle(game);
    expect(might(game.state, game.state.cards[a])).toBe(6);
    expect(might(game.state, game.state.cards[b])).toBe(4);
  });
  it("Hidden restricts both chosen units to the hiding battlefield", () => {
    const game = setup({
      hand: [swap],
      board: [
        { cardId: small, location: "battlefield:0" },
        { cardId: big, location: "battlefield:0" },
        { cardId: unit, location: "battlefield:1" },
      ],
    });
    const spell = game.id("p1", swap),
      a = game.id("p1", small),
      b = game.id("p1", big);
    game.power("p1", runes.calm);
    game.playerOne.hide(spell, "battlefield:0");
    game.playerOne.endTurn();
    settle(game);
    game.playerTwo.endTurn();
    settle(game);
    game.playerOne.expectFailure({
      type: "play",
      card: spell,
      targets: [[a], [game.id("p1", unit)]],
    });
    game.playerOne.play(spell, { targets: [[a], [b]] });
    settle(game);
    expect(might(game.state, game.state.cards[a])).toBe(8);
    expect(game.state.players.p1.energy).toBe(0);
  });
  it("Repeat swaps two independent pairs", () => {
    const game = setup({
      hand: [swap],
      board: [
        { cardId: small, location: "battlefield:0" },
        { cardId: big, location: "battlefield:0" },
        { cardId: small, location: "battlefield:1" },
        { cardId: unit, location: "battlefield:1" },
        { cardId: "sfd-078-221" },
      ],
    });
    const [a, c] = game.ids("p1", small),
      b = game.id("p1", big),
      d = game.id("p1", unit);
    game.power("p1", runes.mind);
    game.playerOne.activate(game.id("p1", "sfd-078-221"), 0);
    settle(game);
    game.energy("p1", 4);
    game.power("p1", runes.chaos, 4);
    game.playerOne.play(game.id("p1", swap), { repeat: [0], targets: [[a], [b], [c], [d]] });
    settle(game);
    expect([a, b, c, d].map((id) => might(game.state, game.state.cards[id]))).toEqual([8, 2, 4, 2]);
  });

  it("swaps opposing combatants including Shield, without freezing the later Shield loss", () => {
    const game = setup(
      { hand: [swap], board: [{ cardId: big }] },
      { board: [{ cardId: "ogn-054-298", location: "battlefield:0" }] },
    );
    const a = game.id("p1", big),
      b = game.id("p2", "ogn-054-298");
    game.playerOne.move([a], "battlefield:0");
    settle(game);
    const before = might(game.state, game.state.cards[b]);
    cast(game, swap, [[a], [b]]);
    expect(might(game.state, game.state.cards[a])).toBe(before);
    expect(might(game.state, game.state.cards[b])).toBe(8);
    closeCombat(game);
    game.playerOne.assignDamage([b]);
    game.playerTwo.assignDamage([a]);
    settle(game);
    expect(game.state.cards[a].zone).toBe("trash");
    expect(might(game.state, game.state.cards[b])).toBe(7);
  });
});
