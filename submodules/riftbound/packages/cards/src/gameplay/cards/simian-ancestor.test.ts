import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

const ancestor = "sfd-047-221";
const monk = "ogn-141-298";
const rune = "ogn-126-298";

describe("Simian Ancestor", () => {
  it("readies when its controller buffs it", () => {
    const game = new RiftboundTestEngine({
      p1: {
        hand: [monk],
        board: [
          { cardId: ancestor, ready: false },
          ...Array.from({ length: 5 }, () => ({ cardId: rune })),
        ],
      },
    });
    const source = game.id("p1", ancestor, "board");
    game.energy("p1", 4);
    game.power("p1", rune);
    game.playerOne.play(game.id("p1", monk, "hand"));
    game.resolveChain();
    game.playerOne.chooseTargets([[source]]);
    game.resolveChain();
    expect(game.state.cards[source].buff).toBe(1);
    expect(game.state.cards[source].ready).toBe(true);
  });
});
