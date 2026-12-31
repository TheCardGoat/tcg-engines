import { describe, expect, it } from "vitest";

import { inspector, big, retreat, setup, settle, play } from "../testing/additional-xp.ts";

describe("Safety Inspector", () => {
  it("without payment each player chooses and kills a friendly unit in turn order", () => {
    const game = setup(
      { hand: [inspector], board: [{ cardId: big }] },
      { board: [{ cardId: big }] },
    );
    const own = game.id("p1", big),
      enemy = game.id("p2", big);
    play(game, inspector);
    expect(game.state.prompt?.player).toBe("p1");
    game.playerOne.chooseCards([own]);
    expect(game.state.cards[own].zone).toBe("trash");
    expect(game.state.prompt?.player).toBe("p2");
    game.playerTwo.chooseCards([enemy]);
    settle(game);
    expect(game.state.cards[enemy].zone).toBe("trash");
  });
  it("can sacrifice the Inspector itself and still makes the opponent sacrifice", () => {
    const game = setup({ hand: [inspector] }, { board: [{ cardId: big }] });
    play(game, inspector);
    const self = game.id("p1", inspector),
      enemy = game.id("p2", big);
    game.playerOne.chooseCards([self]);
    expect(game.state.cards[self].zone).toBe("trash");
    game.playerTwo.chooseCards([enemy]);
    settle(game);
    expect(game.state.cards[enemy].zone).toBe("trash");
  });
  it("spending three XP exempts its controller without changing the resource cost", () => {
    const game = setup(
      { xp: 3, hand: [inspector], board: [{ cardId: big }] },
      { board: [{ cardId: big }] },
    );
    const energy = game.state.players.p1.energy,
      power = game.state.players.p1.power.order ?? 0;
    play(game, inspector, true);
    expect(game.state.players.p1.xp).toBe(0);
    expect(game.state.players.p1.energy).toBe(energy - 5);
    expect(game.state.players.p1.power.order).toBe(power - 1);
    expect(game.state.prompt?.player).toBe("p2");
    game.playerTwo.chooseCards([game.id("p2", big)]);
    settle(game);
    expect(game.ids("p1", big, "board")).toHaveLength(1);
    expect(game.ids("p1", inspector, "board")).toHaveLength(1);
  });
  it("having XP does not exempt its controller unless payment was selected", () => {
    const game = setup({ xp: 3, hand: [inspector] });
    play(game, inspector);
    expect(game.state.players.p1.xp).toBe(3);
    expect(game.state.prompt?.player).toBe("p1");
  });
  it("rejects insufficient XP without moving the unit or paying resources", () => {
    const game = setup({ xp: 2, hand: [inspector] });
    const before = game.state;
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", inspector),
      payAdditional: true,
    });
    expect(game.state).toEqual(before);
  });
  it("a paid trigger preserves the exemption after the Inspector leaves", () => {
    const game = setup(
      { xp: 3, hand: [inspector, retreat], board: [{ cardId: big }] },
      { board: [{ cardId: big }] },
    );
    game.playerOne.play(game.id("p1", inspector), { payAdditional: true });
    const id = game.id("p1", inspector);
    game.playerOne.play(game.id("p1", retreat), { targets: [[id]] });
    settle(game);
    expect(game.state.cards[id].zone).toBe("hand");
    expect(game.state.prompt?.player).toBe("p2");
    game.playerTwo.chooseCards([game.id("p2", big)]);
    settle(game);
    expect(game.ids("p1", big, "board")).toHaveLength(1);
  });
  it("finishes a paid trigger when the opponent controls no units", () => {
    const game = setup({ xp: 3, hand: [inspector] });
    play(game, inspector, true);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
    expect(game.ids("p1", inspector, "board")).toHaveLength(1);
  });
});
