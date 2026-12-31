import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";

const fields = ["ogn-280-298", "ogn-297-298"];
const runes = (count: number) => Array.from({ length: count }, () => ({ cardId: "ogn-126-298" }));

describe("Stand United", () => {
  it("Stand United stacks for each counter, affects later buffs, and expires without removing counters", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-053-298", "ogn-053-298", "ogn-146-298"],
          board: [...runes(6), { cardId: "ogn-078-298", buff: 2 }],
        },
        p2: { board: [{ cardId: "ogn-219-298", buff: 1 }] },
      },
      fields,
    );
    const lee = game.id("p1", "ogn-078-298"),
      enemy = game.id("p2", "ogn-219-298", "board");
    game.energy("p1", 6);
    for (const expectedMight of [11, 17]) {
      game.playerOne.play(game.id("p1", "ogn-053-298", "hand"), { targets: [[lee]] });
      game.resolveChain();
      expect(might(game.state, game.state.cards[lee])).toBe(expectedMight);
      expect(might(game.state, game.state.cards[enemy])).toBe(5);
    }
    game.playerOne.activate(lee, 0);
    game.resolveChain();
    expect(might(game.state, game.state.cards[lee])).toBe(20);
    game.playerOne.play(game.id("p1", "ogn-146-298"), { costs: [[lee]], targets: [[lee]] });
    game.resolveChain();
    expect(might(game.state, game.state.cards[lee])).toBe(17);
    game.playerOne.endTurn();
    expect(game.state.cards[lee].buff).toBe(4);
    expect(might(game.state, game.state.cards[lee])).toBe(9);
  });
  it("a Hidden Stand United restricts its target but enhances buffs at every location", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-053-298"],
          board: [
            ...runes(1),
            { cardId: "ogn-078-298", buff: 2 },
            { cardId: "ogn-219-298", location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    const lee = game.id("p1", "ogn-078-298"),
      guard = game.id("p1", "ogn-219-298", "board"),
      spell = game.id("p1", "ogn-053-298");
    game.power("p1", "ogn-126-298");
    game.playerOne.hide(spell, "battlefield:0");
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    game.resolveChain();
    game.playerOne.expectFailure({ type: "play", card: spell, targets: [[lee]] });
    game.playerOne.play(spell, { targets: [[guard]] });
    game.resolveChain();
    expect(might(game.state, game.state.cards[lee])).toBe(9);
    expect(might(game.state, game.state.cards[guard])).toBe(6);
  });
});
