import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { expectCombatMightKeyword } from "../testing/keywords.ts";

describe("Inferna", () => {
  it("can Ambush into a battlefield with a friendly unit", () => {
    const rune = "ogn-007-298",
      unit = "ogn-219-298";
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["unl-002-219"],
          board: [{ cardId: rune }, { cardId: rune }, { cardId: unit }],
        },
        p2: { board: [{ cardId: unit, location: "battlefield:0" }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const card = game.id("p1", "unl-002-219", "hand");
    game.energy("p1", 2);
    game.playerOne.move([game.id("p1", unit, "board")], "battlefield:0");
    game.playerOne.play(card, { location: "battlefield:0" });
    game.resolveChain();
    expect(game.state.cards[card]).toMatchObject({ zone: "board", location: "battlefield:0" });
  });
  it("gains Assault while attacking", () => expectCombatMightKeyword("unl-002-219", "assault", 2));
});
