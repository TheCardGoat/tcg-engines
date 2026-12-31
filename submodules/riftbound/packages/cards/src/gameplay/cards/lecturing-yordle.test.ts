import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

const yordle = "ogn-087-298";
const rune = "ogn-089-298";
const card = "ogn-219-298";

describe("Lecturing Yordle", () => {
  it("draws a card when played", () => {
    const game = new RiftboundTestEngine({
      p1: {
        hand: [yordle],
        deck: [card],
        board: Array.from({ length: 3 }, () => ({ cardId: rune })),
      },
    });
    const top = game.id("p1", card, "deck");
    game.energy("p1", 3);
    game.playerOne.play(game.id("p1", yordle, "hand"));
    game.resolveChain();
    expect(game.state.cards[top].zone).toBe("hand");
    expect(game.state.players.p1.deck).toHaveLength(0);
  });

  it("must be assigned combat damage before a non-Tank ally", () => {
    const attacker = "ogn-088-298";
    const ally = "ogn-044-298";
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: attacker }] },
        p2: {
          board: [
            { cardId: yordle, location: "battlefield:0" },
            { cardId: ally, location: "battlefield:0" },
          ],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    game.playerOne.move([game.id("p1", attacker, "board")], "battlefield:0");
    for (let i = 0; i < 20 && !game.state.prompt; i++) game.pass();
    expect(game.state.prompt).toMatchObject({ type: "damage", player: "p1" });
    const tank = game.id("p2", yordle, "board");
    const other = game.id("p2", ally, "board");
    game.playerOne.expectFailure({ type: "assignDamage", order: [other, tank] });
    game.playerOne.assignDamage([tank, other]);
    expect(game.state.showdown?.assignments.p1?.[tank]).toBeGreaterThan(0);
  });
});
