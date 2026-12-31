import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { definition } from "../../../../engine/src/index.ts";

import {
  mirror,
  reflection,
  unit,
  broker,
  runes,
  setup,
  settle,
  value,
} from "../testing/reflection-copies.ts";

describe("Repeat links each Reflection", () => {
  it("Repeat links each Reflection only to its own target", () => {
    const portal = "sfd-078-221";
    const game = setup({
      hand: [mirror],
      board: [{ cardId: portal }, { cardId: unit }, { cardId: broker }],
    });
    game.power("p1", runes.body);
    game.playerOne.activate(game.id("p1", portal), 0);
    settle(game);
    game.energy("p1", 6);
    game.power("p1", runes.mind, 4);
    game.playerOne.play(game.id("p1", mirror), {
      repeat: [0],
      targets: [[game.id("p1", unit, "board")], [game.id("p1", broker)]],
    });
    settle(game);
    const tokens = game.ids("p1", reflection, "board");
    expect(tokens).toHaveLength(2);
    expect(tokens.map((id) => definition(game.state.cards[id]).name).sort()).toEqual(
      [getGameplayCard(unit).name, "Honest Broker"].sort(),
    );
    expect(tokens.map((id) => value(game, id)).sort()).toEqual([2, 4]);
  });
});
