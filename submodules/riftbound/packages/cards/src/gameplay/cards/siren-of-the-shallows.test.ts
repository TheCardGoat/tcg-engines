import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { expectDisarm } from "../testing/keywords.ts";
import { expectGankingMovement } from "../testing/ganking.ts";

describe("Siren of the Shallows", () => {
  it("enters play as a unit", () => {
    const rune = "ogn-166-298";
    const game = new RiftboundTestEngine({
      p1: { hand: ["rad-097-167"], board: [{ cardId: rune }, { cardId: rune }] },
    });
    const card = game.id("p1", "rad-097-167", "hand");
    game.energy("p1", 2);
    game.playerOne.play(card);
    game.resolveChain();
    expect(game.state.cards[card].zone).toBe("board");
  });
  it("reduces a local enemy when attacking", () => expectDisarm("rad-097-167", 1));
  it("can move between battlefields", () => expectGankingMovement("rad-097-167"));
});
