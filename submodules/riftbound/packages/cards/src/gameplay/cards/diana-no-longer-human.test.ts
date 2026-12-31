import { expectAmbush } from "../testing/ambush.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { might } from "../../../../engine/src/index.ts";

import { inferna, diana, discipline, setup, fund, settle, cast } from "../testing/ambush.ts";

describe("Diana grows", () => {
  it("Diana grows for a friendly spell, not a friendly unit", () => {
    const game = setup({ hand: [discipline, inferna], board: [{ cardId: diana }] });
    const id = game.id("p1", diana),
      printed = getGameplayCard(diana).might!;
    cast(game, discipline, [[id]]);
    settle(game);
    expect(might(game.state, game.state.cards[id])).toBe(printed + 4);
    fund(game, inferna);
    game.playerOne.play(game.id("p1", inferna));
    settle(game);
    expect(might(game.state, game.state.cards[id])).toBe(printed + 4);
    game.playerOne.endTurn();
    expect(might(game.state, game.state.cards[id])).toBe(printed);
  });
  it("can be played as a reaction during a showdown", () => expectAmbush("unl-149-219"));
});
