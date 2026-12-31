import { describe, expect, it } from "vitest";

import {
  unit,
  retreat,
  setup,
  cast,
  end,
  ivern,
  gear,
  choose,
  pick,
} from "../testing/unleashed-private-choices.ts";

describe("Ivern, Nurturer", () => {
  it("inspects on play, draws a pet, recycles the rest, and buffs a friendly unit", () => {
    const game = setup({ hand: [ivern], deck: ["ogn-013-298", gear, retreat, unit] });
    const original = [...game.state.players.p1.deck];
    cast(game, ivern);
    pick(game, [original[0]]);
    expect(game.state.cards[original[0]].zone).toBe("hand");
    expect(game.state.players.p1.deck[0]).toBe(original[3]);
    expect(new Set(game.state.players.p1.deck.slice(1))).toEqual(new Set(original.slice(1, 3)));
    choose(game, [[game.id("p1", ivern, "board")]]);
    expect(game.state.cards[game.id("p1", ivern, "board")].buff).toBe(1);
  });
  it("triggers on hold and permits reactions to the later buff", () => {
    const game = setup({
      hand: [retreat],
      deck: ["ogn-013-298", gear, retreat, unit, unit],
      board: [{ cardId: ivern, location: "battlefield:0" }],
    });
    end(game);
    end(game);
    expect(game.state.prompt?.type).toBe("inspectDeck");
    const top = game.state.players.p1.deck[0];
    pick(game, [top]);
    const card = game.id("p1", ivern, "board");
    game.playerOne.chooseTargets([[card]]);
    cast(game, retreat, [[card]]);
    expect(game.state.cards[card]).toMatchObject({ zone: "hand", buff: 0 });
  });
});
