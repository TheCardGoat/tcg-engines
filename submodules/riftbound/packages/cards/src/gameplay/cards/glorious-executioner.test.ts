import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";

import {
  legend,
  unit,
  small,
  big,
  setup,
  settle,
  start,
  fight,
  results,
} from "../testing/combat-win-triggers.ts";

describe("triggers once for winning", () => {
  it.each(["p1", "p2"] as const)(
    "triggers once for winning player %s, not once per surviving unit",
    (winner) => {
      const game = setup(
        {
          legend,
          board: winner === "p1" ? [{ cardId: big }, { cardId: unit }] : [{ cardId: small }],
        },
        {
          legend,
          board:
            winner === "p1"
              ? [{ cardId: small, location: "battlefield:0" }]
              : [
                  { cardId: big, location: "battlefield:0" },
                  { cardId: unit, location: "battlefield:0" },
                ],
        },
      );
      const attackers = Object.values(game.state.cards)
        .filter(
          (c) =>
            c.controller === "p1" &&
            c.zone === "board" &&
            getGameplayCard(c.cardId).kind === "unit",
        )
        .map((c) => c.id);
      start(game, attackers);
      fight(game);
      expect(results(game)).toEqual([
        expect.objectContaining({ player: winner, location: "battlefield:0" }),
      ]);
      expect(game.state.players[winner].hand).toHaveLength(0);
      expect(game.state.chain).toHaveLength(1);
      settle(game);
      expect(game.state.players[winner].hand).toHaveLength(1);
      expect(game.state.players[winner === "p1" ? "p2" : "p1"].hand).toHaveLength(0);
    },
  );
});
