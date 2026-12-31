import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";

import {
  downwell,
  unit,
  big,
  blade,
  runes,
  setup,
  settle,
  cast,
} from "../testing/counter-chain.ts";

describe("Downwell", () => {
  it("returns every unit and gear to its owner, clears attachments and statuses, and removes tokens", () => {
    const game = setup(
      {
        hand: [downwell],
        board: [
          { cardId: unit, location: "battlefield:0", buff: 1, damage: 1 },
          { cardId: blade, owner: "p2" },
          { cardId: "sfd-t03" },
          { cardId: "token:sand-soldier" },
        ],
      },
      {
        board: [{ cardId: big, location: "battlefield:1" }, { cardId: "ogn-098-298" }],
        legend: "ogn-267-298",
      },
    );
    const bearer = game.id("p1", unit),
      gear = game.id("p1", blade);
    game.energy("p1", 1);
    game.power("p1", runes.body);
    game.playerOne.activate(gear, 0, { targets: [[bearer]] });
    settle(game);
    const unitsAndGear = Object.values(game.state.cards)
      .filter(
        (c) => c.zone === "board" && ["unit", "gear"].includes(getGameplayCard(c.cardId).kind),
      )
      .map((c) => c.id);
    const runeCount = Object.values(game.state.cards).filter(
      (c) => c.zone === "board" && getGameplayCard(c.cardId).kind === "rune",
    ).length;
    cast(game, downwell);
    for (const id of unitsAndGear) {
      const c = game.state.cards[id];
      expect(c.zone).toBe(getGameplayCard(c.cardId).token ? "removed" : "hand");
      expect(c.attachedTo).toBeUndefined();
      expect(c.buff).toBe(0);
      expect(c.damage).toBe(0);
    }
    expect(game.state.players.p2.hand).toContain(gear);
    expect(
      Object.values(game.state.cards).filter(
        (c) => c.zone === "board" && getGameplayCard(c.cardId).kind === "rune",
      ),
    ).toHaveLength(runeCount - 2);
    expect(game.state.cards[game.id("p2", "ogn-267-298")].zone).toBe("legend");
  });
});
