import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, settle } from "../testing/triggers.ts";

describe("Sona", () => {
  it("Sona's battlefield condition is checked when the turn ends, not after a reaction returns her", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-104-298"],
          board: [...resources(), { cardId: "ogn-073-298", location: "battlefield:0" }],
        },
      },
      fields,
    );
    const sona = game.id("p1", "ogn-073-298");
    game.energy("p1", 4);
    game.playerOne.endTurn();
    const exhausted = Object.values(game.state.cards)
      .filter(
        (card) =>
          card.controller === "p1" &&
          card.zone === "board" &&
          !card.ready &&
          getGameplayCard(card.cardId).kind === "rune",
      )
      .slice(0, 4)
      .map((card) => card.id);
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.chooseTargets([exhausted]);
    game.playerOne.play(game.id("p1", "ogn-104-298"), { targets: [[sona]] });
    settle(game);
    expect(game.state.cards[sona].zone).toBe("hand");
    expect(exhausted.every((id) => game.state.cards[id].ready)).toBe(true);
  });
});
