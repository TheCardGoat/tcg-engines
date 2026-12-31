import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";

import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";

import { fields, resources, play, settle } from "../testing/triggers.ts";

describe("Pirate's Haven", () => {
  it("Pirate's Haven requires an actual ready and remembers its subject through reactions", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-146-298", "ogn-146-298", "ogn-146-298", "ogn-104-298"],
          board: [
            ...resources(),
            { cardId: "ogn-143-298" },
            { cardId: "ogn-219-298", ready: false },
          ],
        },
      },
      fields,
    );
    const guard = game.id("p1", "ogn-219-298", "board");
    play(game, "ogn-146-298", [[guard]]);
    game.pass();
    game.pass();
    expect(game.state.cards[guard].ready).toBe(true);
    expect(game.state.chain).toHaveLength(1);
    play(game, "ogn-104-298", [[guard]]);
    settle(game);
    expect(game.state.cards[guard]).toMatchObject({ zone: "hand", modifiers: [] });
    play(game, "ogn-219-298");
    settle(game);
    play(game, "ogn-146-298", [[guard]]);
    settle(game);
    expect(might(game.state, game.state.cards[guard])).toBe(5);
    play(game, "ogn-146-298", [[guard]]);
    settle(game);
    expect(might(game.state, game.state.cards[guard])).toBe(5);
  });
  it("Pirate's Haven triggers during Awakening only for previously exhausted units", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [
            { cardId: "ogn-143-298" },
            { cardId: "ogn-219-298", ready: false },
            { cardId: "ogn-049-298" },
          ],
        },
      },
      fields,
    );
    const guard = game.id("p1", "ogn-219-298", "board"),
      poro = game.id("p1", "ogn-049-298");
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    settle(game);
    expect(might(game.state, game.state.cards[guard])).toBe(5);
    expect(might(game.state, game.state.cards[poro])).toBe(getGameplayCard("ogn-049-298").might);
  });
});
