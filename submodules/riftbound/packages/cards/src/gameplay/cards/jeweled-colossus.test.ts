import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { expectCombatMightKeyword } from "../testing/keywords.ts";

describe("Jeweled Colossus", () => {
  it("can recycle the top card when played", () => {
    const rune = "ogn-089-298";
    const game = new RiftboundTestEngine({
      p1: { hand: ["ogn-086-298"], board: Array.from({ length: 5 }, () => ({ cardId: rune })) },
    });
    const top = game.state.players.p1.deck[0];
    game.energy("p1", 5);
    game.playerOne.play(game.id("p1", "ogn-086-298", "hand"));
    game.resolveChain();
    expect(game.state.prompt).toMatchObject({ type: "cards", reason: "predict", options: [top] });
    game.playerOne.chooseCards([top]);
    game.resolveChain();
    expect(game.state.players.p1.deck.at(-1)).toBe(top);
  });
  it("gains Shield while defending", () => expectCombatMightKeyword("ogn-086-298", "shield", 1));
});
