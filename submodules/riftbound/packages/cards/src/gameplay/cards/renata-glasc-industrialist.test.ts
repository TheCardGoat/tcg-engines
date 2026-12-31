import { describe, expect, it } from "vitest";

import { applyAction } from "../../../../engine/src/index.ts";

import {
  industrialist,
  unit,
  recruit,
  gold,
  forge,
  golem,
  setup,
  settle,
  fund,
  play,
} from "../testing/spiritforged-passives.ts";

describe("Renata Glasc, Industrialist", () => {
  it("lets Recruit tokens enter ready without a ready event or changing existing tokens", () => {
    const game = setup({
      hand: [forge, industrialist],
      board: [{ cardId: recruit, ready: false }],
    });
    const old = game.id("p1", recruit);
    play(game, industrialist);
    expect(game.state.cards[game.id("p1", industrialist)].ready).toBe(false);
    expect(game.state.cards[old].ready).toBe(false);
    play(game, forge);
    const created = game.ids("p1", recruit).filter((id) => id !== old);
    expect(created).toHaveLength(1);
    expect(game.state.cards[created[0]].ready).toBe(true);
    expect(game.state.events.some((e) => e.type === "readied" && e.card === created[0])).toBe(
      false,
    );
  });
  it("overrides exhausted Gold entry and allows immediate spending", () => {
    const game = setup({ hand: [golem], board: [{ cardId: industrialist }] });
    play(game, golem);
    const tokens = game.ids("p1", gold, "board");
    expect(tokens).toHaveLength(4);
    expect(tokens.every((id) => game.state.cards[id].ready)).toBe(true);
    expect(game.state.cards[game.id("p1", golem)].ready).toBe(false);
    game.playerOne.activate(tokens[0], 0, { costs: [[tokens[0]]] });
    settle(game);
    expect(game.state.cards[tokens[0]].zone).not.toBe("board");
    expect(game.state.players.p1.power).toMatchObject({ universal: 1 });
    expect(
      game.state.events.some((e) => e.type === "readied" && tokens.includes(e.card ?? "")),
    ).toBe(false);
  });
  it("applies to each token with a separately chosen location", () => {
    const game = setup({
      board: [
        { cardId: industrialist },
        { cardId: "sfd-168-221" },
        { cardId: unit, location: "battlefield:0" },
        { cardId: unit, location: "battlefield:1" },
      ],
    });
    game.playerOne.activate(game.id("p1", "sfd-168-221"), 0);
    settle(game);
    for (const location of ["p1:base", "battlefield:0", "battlefield:1"] as const)
      game.playerOne.chooseLocation(location);
    settle(game);
    expect(game.ids("p1", recruit)).toHaveLength(3);
    expect(game.ids("p1", recruit).every((id) => game.state.cards[id].ready)).toBe(true);
  });
  it("uses controller rather than owner, and never grants readiness to the opponent's tokens", () => {
    const game = setup(
      { hand: [forge], board: [{ cardId: industrialist, owner: "p2" }] },
      { hand: [forge] },
    );
    play(game, forge);
    expect(game.state.cards[game.id("p1", recruit)].ready).toBe(true);
    game.playerOne.endTurn();
    settle(game);
    play(game, forge, [], "p2");
    expect(game.state.cards[game.id("p2", recruit)].ready).toBe(false);
  });
  it("checks the aura when the token enters after a response", () => {
    const game = setup({ hand: [forge, "ogn-104-298"], board: [{ cardId: industrialist }] });
    fund(game, forge);
    game.playerOne.play(game.id("p1", forge));
    play(game, "ogn-104-298", [[game.id("p1", industrialist)]]);
    expect(game.state.cards[game.id("p1", recruit)].ready).toBe(false);
  });
  it("ready entry does not count as readying by an effect for Stalwart Warden", () => {
    const game = setup(
      { hand: [forge], board: [{ cardId: industrialist }] },
      { board: [{ cardId: "ogn-070-298", location: "battlefield:0" }] },
    );
    play(game, forge);
    expect(game.state.cards[game.id("p1", recruit)].ready).toBe(true);
  });
  it("preserves entry replacement across JSON continuation", () => {
    const game = setup({ hand: [golem], board: [{ cardId: industrialist }] });
    fund(game, golem);
    game.playerOne.play(game.id("p1", golem));
    let restored = JSON.parse(JSON.stringify(game.state)) as typeof game.state;
    while (game.state.chain.length) {
      const action = { type: "pass" as const };
      const result = applyAction(restored, restored.priority, action);
      expect(result.ok).toBe(true);
      if (!result.ok) throw new Error(result.error);
      restored = result.state;
      game.pass();
    }
    expect(restored).toEqual(game.state);
    expect(game.ids("p1", gold).every((id) => restored.cards[id].ready)).toBe(true);
  });
});
