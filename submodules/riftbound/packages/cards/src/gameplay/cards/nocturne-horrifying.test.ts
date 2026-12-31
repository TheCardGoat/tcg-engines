import { expectGankingMovement } from "../testing/ganking.ts";
import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, runeIds, resources, play, settle } from "../testing/inspection-replacement.ts";

describe("Nocturne, Horrifying", () => {
  it("moves between battlefields with Ganking", () => expectGankingMovement("ogn-194-298"));
  it("queues the replacement play before the parent finishes and charges one Power of any domain afterward", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-183-298"],
          board: resources(),
          deck: ["ogn-194-298", "ogn-219-298", "ogn-049-298"],
        },
      },
      fields,
    );
    const [nocturne, chosen, recycled] = game.state.players.p1.deck;
    play(game, "ogn-183-298");
    settle(game);
    game.playerOne.inspectReplacement(nocturne, "play");
    expect(game.state.prompt).toMatchObject({ type: "inspectDeck", cards: [chosen, recycled] });
    expect(game.state.cards[nocturne].zone).toBe("chain");
    expect(game.state.pendingPlays?.[0]).toMatchObject({
      card: nocturne,
      cost: { energy: 0, power: 1, domains: [] },
      original: { zone: "banished" },
    });
    expect(game.state.players.p1.played).toBe(0);
    game.playerOne.expectFailure({ type: "play", card: nocturne });
    game.playerOne.chooseCards([chosen]);
    expect(game.state.prompt?.type).toBe("finalizePlay");
    expect(game.state.players.p1.played).toBe(1);
    expect(game.state.players.p1.hand).toEqual([chosen]);
    expect(game.state.players.p1.deck).toEqual([recycled]);
    game.playerOne.expectFailure({ type: "play", card: nocturne });
    game.power("p1", runeIds.fury);
    game.playerOne.play(nocturne);
    expect(game.state.cards[nocturne]).toMatchObject({ zone: "board", ready: false });
    expect(game.state.players.p1.power.fury).toBe(0);
    expect(game.state.players.p1.energy).toBe(0);
  });
});
