import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
import { expectCombatMightKeyword } from "../testing/keywords.ts";

const fields = ["ogn-280-298", "ogn-297-298"];
const runes = (count: number) => Array.from({ length: count }, () => ({ cardId: "ogn-126-298" }));

describe("Lee Sin, Ascetic", () => {
  it("gains Shield while defending", () => expectCombatMightKeyword("ogn-078-298", "shield", 1));
  it("Lee Sin can gain successive buffs, keep them across turns, and lose them when returned", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-104-298"], board: [...runes(1), { cardId: "ogn-078-298" }] } },
      fields,
    );
    const lee = game.id("p1", "ogn-078-298");
    for (let count = 1; count <= 2; count++) {
      game.playerOne.activate(lee, 0);
      game.resolveChain();
      expect(game.state.cards[lee].buff).toBe(count);
      expect(might(game.state, game.state.cards[lee])).toBe(5 + count);
      if (count === 1) {
        game.playerOne.endTurn();
        game.playerTwo.endTurn();
      }
    }
    game.energy("p1", 1);
    game.playerOne.play(game.id("p1", "ogn-104-298"), { targets: [[lee]] });
    game.resolveChain();
    expect(game.state.cards[lee]).toMatchObject({ zone: "hand", buff: 0 });
  });
});
