import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, suggestedActions } from "../../../../engine/src/index.ts";

const fields = ["ogn-280-298", "ogn-297-298"];
const runes = (count: number) => Array.from({ length: count }, () => ({ cardId: "ogn-126-298" }));

describe("Albus Ferros", () => {
  it("Albus Ferros allows a repeated unit ID for each counter, then channels exactly that many runes", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-230-298"],
          board: [...runes(4), { cardId: "ogn-078-298", buff: 3 }],
          runeDeck: Array<string>(4).fill("ogn-126-298"),
        },
        p2: { board: [{ cardId: "ogn-219-298", buff: 1 }] },
      },
      fields,
    );
    const lee = game.id("p1", "ogn-078-298"),
      enemy = game.id("p2", "ogn-219-298", "board");
    game.energy("p1", 4);
    game.playerOne.play(game.id("p1", "ogn-230-298"));
    game.resolveChain();
    const valid = [...suggestedActions(game.state, "p1")].filter(
      (action) => action.type === "chooseCards",
    );
    expect(valid).toHaveLength(4); // zero, one, two, or three counters, without duplicates
    game.playerOne.expectFailure({ type: "chooseCards", cards: [lee, lee, lee, lee] });
    game.playerOne.expectFailure({ type: "chooseCards", cards: [enemy] });
    expect(game.state.cards[lee].buff).toBe(3);
    game.playerOne.chooseCards([lee, lee]);
    expect(game.state.cards[lee].buff).toBe(1);
    expect(game.state.players.p1.runeDeck).toHaveLength(2);
    expect(game.state.events.filter((event) => event.type === "channel")).toHaveLength(2);
  });
  it("Albus Ferros can spend more buffs than remaining runes without a fallback draw", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-230-298"],
          board: [...runes(4), { cardId: "ogn-078-298", buff: 3 }],
          runeDeck: ["ogn-126-298"],
        },
      },
      fields,
    );
    const lee = game.id("p1", "ogn-078-298");
    game.energy("p1", 4);
    game.playerOne.play(game.id("p1", "ogn-230-298"));
    game.resolveChain();
    game.playerOne.chooseCards([lee, lee, lee]);
    expect(game.state.cards[lee].buff).toBe(0);
    expect(game.state.players.p1.runeDeck).toEqual([]);
    expect(game.state.players.p1.hand).toEqual([]);
  });
});
