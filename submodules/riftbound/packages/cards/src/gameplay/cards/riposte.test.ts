import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { might } from "../../../../engine/src/index.ts";

import { riposte, unit, punch, setup, settle, start, cast } from "../testing/counter-chain.ts";

describe("Riposte", () => {
  it("uses printed Energy cost and expires the Might at turn end", () => {
    const game = setup({ hand: [punch] }, { hand: [riposte], board: [{ cardId: unit }] });
    const target = game.id("p2", unit),
      cost = getGameplayCard(punch).cost.energy;
    start(game, punch, [[target]]);
    cast(game, riposte, [[target], [game.id("p1", punch)]], "p2");
    expect(might(game.state, game.state.cards[target])).toBe(4 + cost);
    game.playerOne.endTurn();
    settle(game);
    expect(might(game.state, game.state.cards[target])).toBe(4);
  });
  it("may counter its controller's own spell", () => {
    const game = setup({ hand: [punch, riposte], board: [{ cardId: unit }] });
    const target = game.id("p1", unit);
    start(game, punch, [[target]]);
    cast(game, riposte, [[target], [game.id("p1", punch)]]);
    expect(might(game.state, game.state.cards[target])).toBe(
      4 + getGameplayCard(punch).cost.energy,
    );
    expect(game.state.players.p1.played).toBe(1);
  });
  it("still counters if its friendly unit leaves, but cannot gain Might from an absent spell", () => {
    const game = setup(
      { hand: [punch] },
      { hand: [riposte, "ogn-104-298"], board: [{ cardId: unit }] },
    );
    const target = game.id("p2", unit);
    start(game, punch, [[target]]);
    start(game, riposte, [[target], [game.id("p1", punch)]], "p2");
    cast(game, "ogn-104-298", [[target]], "p2");
    expect(game.state.players.p1.played).toBe(0);
    const absent = setup(
      { hand: [punch, "ogn-064-298"] },
      { hand: [riposte], board: [{ cardId: unit }] },
    );
    const survivor = absent.id("p2", unit);
    start(absent, punch, [[survivor]]);
    const spell = absent.id("p1", punch);
    start(absent, riposte, [[survivor], [spell]], "p2");
    cast(absent, "ogn-064-298", [[spell]]);
    expect(might(absent.state, absent.state.cards[survivor])).toBe(4);
  });
});
