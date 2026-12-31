import { describe, expect, it } from "vitest";

import {
  merciless,
  unit,
  blade,
  setup,
  settle,
  fund,
  move,
  chooseTarget,
  close,
} from "../testing/spiritforged-assault.ts";

describe("Lucian, Merciless", () => {
  it("readies on first conquest only, including an open battlefield", () => {
    const game = setup({ hand: ["ogn-173-298"], board: [{ cardId: merciless }] });
    const id = game.id("p1", merciless);
    move(game, id);
    game.pass();
    game.pass();
    expect(game.state.cards[id].ready).toBe(false);
    expect(game.state.chain).toHaveLength(1);
    settle(game);
    expect(game.state.cards[id].ready).toBe(true);
    fund(game, "ogn-173-298");
    game.playerOne.play(game.id("p1", "ogn-173-298", "hand"), {
      targets: [[id]],
      destinations: ["p1:base"],
    });
    settle(game);
    move(game, id, "battlefield:1");
    close(game);
    expect(game.state.cards[id].ready).toBe(false);
  });
  it("does not ready when a different friendly unit conquers", () => {
    const game = setup({ board: [{ cardId: merciless, ready: false }, { cardId: unit }] });
    move(game, game.id("p1", unit));
    close(game);
    expect(game.state.cards[game.id("p1", merciless)].ready).toBe(false);
  });
  it("retains Weaponmaster's one-Power Equip discount", () => {
    const game = setup({ hand: [merciless], board: [{ cardId: blade }] });
    fund(game, merciless);
    const id = game.id("p1", merciless, "hand"),
      gear = game.id("p1", blade);
    game.playerOne.play(id);
    chooseTarget(game, gear);
    settle(game);
    expect(game.state.prompt).toMatchObject({
      type: "equipPayment",
      options: [{ cost: { energy: 0, power: 0 } }],
    });
    game.act("p1", { type: "payEquip", pay: true, ability: 0 });
    settle(game);
    expect(game.state.cards[gear].attachedTo?.id).toBe(id);
  });
});
