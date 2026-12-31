import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
const runes = (n: number, cardId = "ogn-126-298") => Array.from({ length: n }, () => ({ cardId }));
const fields = ["ogn-280-298", "ogn-297-298"];

describe("Meditation", () => {
  it("draws one card when the optional cost is declined", () => {
    const game = new RiftboundTestEngine({ p1: { hand: ["ogn-048-298"], board: runes(2) } });
    game.energy("p1", 2);
    game.playerOne.play(game.id("p1", "ogn-048-298", "hand"));
    game.resolveChain();
    expect(game.state.players.p1.hand).toHaveLength(1);
  });
  it("Meditation only accepts a ready friendly unit and draws two after the cost", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-048-298"],
          board: [...runes(2), { cardId: "ogn-219-298" }, { cardId: "ogn-049-298", ready: false }],
        },
        p2: { board: [{ cardId: "ogn-219-298" }] },
      },
      fields,
    );
    game.energy("p1", 2);
    const card = game.id("p1", "ogn-048-298");
    for (const id of [game.id("p2", "ogn-219-298"), game.id("p1", "ogn-049-298")])
      game.playerOne.expectFailure({ type: "play", card, costs: [[id]] });
    const unit = game.id("p1", "ogn-219-298", "board");
    game.playerOne.play(card, { costs: [[unit]] });
    expect(game.state.cards[unit].ready).toBe(false);
    expect(game.state.players.p1.hand).toHaveLength(0);
    game.resolveChain();
    expect(game.state.players.p1.hand).toHaveLength(2);
  });
  it("Meditation can decline the optional payment, and countering does not refund it", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-048-298"], board: [...runes(2), { cardId: "ogn-219-298" }] },
        p2: { hand: ["ogn-064-298"], board: runes(5, "ogn-042-298") },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board");
    game.energy("p1", 2);
    const meditation = game.id("p1", "ogn-048-298");
    const declined = game.attempt("p1", { type: "play", card: meditation });
    expect(declined.ok && declined.state.cards[unit].ready).toBe(true);
    game.playerOne.play(meditation, { costs: [[unit]] });
    game.pass();
    game.energy("p2", 5);
    game.power("p2", "ogn-042-298", 2);
    game.playerTwo.play(game.id("p2", "ogn-064-298"), { targets: [[meditation]] });
    game.resolveChain();
    expect(game.state.cards[unit].ready).toBe(false);
    expect(game.state.players.p1.hand).toHaveLength(0);
    expect(game.state.cards[meditation].zone).toBe("trash");
  });
});
