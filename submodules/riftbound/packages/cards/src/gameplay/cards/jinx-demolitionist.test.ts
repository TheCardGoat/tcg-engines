import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { expectAccelerate, expectCombatMightKeyword } from "../testing/keywords.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";

describe("Jinx, Demolitionist", () => {
  it("may pay Accelerate to enter ready", () =>
    expectAccelerate("ogn-030-298", 3, "ogn-007-298", 1));
  it("gains Assault when attacking", () => expectCombatMightKeyword("ogn-030-298", "assault", 2));
  it("discards two chosen cards when played", () => {
    const card = "ogn-030-298",
      one = "ogn-219-298",
      two = "ogn-049-298";
    const game = new RiftboundTestEngine(
      { p1: { hand: [card, one, two], board: resources() } },
      fields,
    );
    const discarded = [game.id("p1", one, "hand"), game.id("p1", two, "hand")];
    play(game, card);
    settle(game);
    expect(game.state.prompt).toMatchObject({ type: "cards", reason: "discard" });
    game.playerOne.chooseCards(discarded);
    settle(game);
    for (const id of discarded) expect(game.state.cards[id].zone).toBe("trash");
    expect(game.state.cards[game.id("p1", card)].zone).toBe("board");
  });
});
