import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

const captain = "sfd-091-221";
const rune = "ogn-126-298";
const unit = "ogn-219-298";

describe("Buhru Captain", () => {
  it.each(["decline", "draw", "buff"] as const)("applies the chosen play effect: %s", (choice) => {
    const game = new RiftboundTestEngine({
      p1: {
        hand: [captain],
        deck: [unit],
        board: Array.from({ length: 4 }, () => ({ cardId: rune })),
      },
    });
    const top = game.id("p1", unit, "deck");
    game.energy("p1", 3);
    game.power("p1", rune);
    game.playerOne.play(game.id("p1", captain, "hand"));
    game.resolveChain();
    const source = game.id("p1", captain, "board");
    game.playerOne.chooseTargets([], { payCost: choice !== "decline" });
    game.resolveChain();
    if (choice !== "decline") {
      expect(game.state.prompt?.type).toBe("choice");
      game.playerOne.chooseOption(choice === "draw" ? 0 : 1);
      game.resolveChain();
    }
    expect(game.state.cards[top].zone).toBe(choice === "draw" ? "hand" : "deck");
    expect(game.state.cards[source].buff ?? 0).toBe(choice === "buff" ? 1 : 0);
  });
});
