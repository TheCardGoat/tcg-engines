import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { expectCombatMightKeyword, expectTankAssignment } from "../testing/keywords.ts";

describe("Shen, Kinkou", () => {
  it("can be played as a Reaction to a controlled battlefield", () => {
    const rune = "ogn-214-298",
      unit = "ogn-219-298";
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-241-298"],
          board: [
            ...Array.from({ length: 4 }, () => ({ cardId: rune })),
            { cardId: unit, location: "battlefield:0" },
          ],
        },
        p2: { hand: ["ogn-058-298"], board: [{ cardId: rune }, { cardId: rune }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const card = game.id("p1", "ogn-241-298", "hand"),
      target = game.id("p1", unit, "board");
    game.playerOne.endTurn();
    game.energy("p2", 2);
    game.playerTwo.play(game.id("p2", "ogn-058-298", "hand"), { targets: [[target]] });
    if (game.state.priority !== "p1") game.pass();
    game.energy("p1", 3);
    game.power("p1", rune);
    game.playerOne.play(card, { location: "battlefield:0" });
    game.resolveChain();
    expect(game.state.cards[card]).toMatchObject({ zone: "board", location: "battlefield:0" });
  });
  it("gains Shield while defending", () => expectCombatMightKeyword("ogn-241-298", "shield", 2));
  it("must be assigned combat damage first", () => expectTankAssignment("ogn-241-298"));
});
