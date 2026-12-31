import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, settle } from "../testing/triggers.ts";
describe("Pack of Wonders", () => {
  it.each(["ogn-219-298", "ogn-186-298"])(
    "exhausts to return another friendly permanent %s",
    (targetCard) => {
      const pack = "ogn-181-298";
      const game = new RiftboundTestEngine(
        {
          p1: { board: [{ cardId: pack }, { cardId: targetCard }] },
          p2: { board: [{ cardId: targetCard }] },
        },
        fields,
      );
      const source = game.id("p1", pack),
        target = game.id("p1", targetCard),
        enemy = game.id("p2", targetCard);
      game.playerOne.expectFailure({
        type: "activate",
        card: source,
        ability: 0,
        targets: [[source]],
      });
      game.playerOne.expectFailure({
        type: "activate",
        card: source,
        ability: 0,
        targets: [[enemy]],
      });
      game.playerOne.activate(source, 0, { targets: [[target]] });
      settle(game);
      expect(game.state.cards[source].ready).toBe(false);
      expect(game.state.cards[target].zone).toBe("hand");
    },
  );
  it("can return a friendly Hidden card", () => {
    const pack = "ogn-181-298",
      card = "ogn-168-298",
      rune = "ogn-166-298",
      unit = "ogn-219-298";
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [card],
          board: [{ cardId: pack }, { cardId: rune }, { cardId: unit, location: "battlefield:0" }],
        },
      },
      fields,
    );
    const hidden = game.id("p1", card),
      source = game.id("p1", pack);
    game.power("p1", rune);
    game.playerOne.hide(hidden, "battlefield:0");
    game.playerOne.activate(source, 0, { targets: [[hidden]] });
    settle(game);
    expect(game.state.cards[hidden].zone).toBe("hand");
  });
});
