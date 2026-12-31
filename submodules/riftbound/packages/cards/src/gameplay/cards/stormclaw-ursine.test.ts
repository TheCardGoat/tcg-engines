import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { expectTankAssignment } from "../testing/keywords.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Stormclaw Ursine", () => {
  it("channels an exhausted rune when played", () => {
    const rune = "ogn-126-298";
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-137-298"], runeDeck: [rune], board: resources() } },
      fields,
    );
    const target = game.id("p1", rune, "runeDeck");
    play(game, "ogn-137-298");
    settle(game);
    expect(game.state.cards[target]).toMatchObject({ zone: "board", ready: false });
  });
  it("must be assigned combat damage first", () => expectTankAssignment("ogn-137-298"));
});
