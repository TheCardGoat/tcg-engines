import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { expectCombatMightKeyword } from "../testing/keywords.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Chemtech Enforcer", () => {
  it("discards a card when played", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-003-298", "ogn-219-298"], board: resources() } },
      fields,
    );
    const discarded = game.id("p1", "ogn-219-298", "hand");
    play(game, "ogn-003-298");
    settle(game);
    game.playerOne.chooseCards([discarded]);
    settle(game);
    expect(game.state.cards[discarded].zone).toBe("trash");
  });
  it("gains Assault while attacking", () => expectCombatMightKeyword("ogn-003-298", "assault", 2));
});
