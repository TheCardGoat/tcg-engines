import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Shadow Watcher", () => {
  it.each([false, true])("enters ready only if a friendly unit died in Beginning: %s", (died) => {
    const card = "unl-037-219",
      sprite = "unl-t07";
    const game = new RiftboundTestEngine(
      { p1: { hand: [card], board: [...resources(), ...(died ? [{ cardId: sprite }] : [])] } },
      fields,
    );
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    settle(game);
    play(game, card);
    settle(game);
    expect(game.state.cards[game.id("p1", card)].ready).toBe(died);
  });
});
