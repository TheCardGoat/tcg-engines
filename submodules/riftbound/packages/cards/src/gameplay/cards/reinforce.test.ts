import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, suggestedActions } from "../../../../engine/src/index.ts";

import { fields, runeIds, resources, play, settle } from "../testing/deck-inspection.ts";

describe("Reinforce", () => {
  it("Reinforce chooses a unit during resolution, recycles the rest, and discounts only Energy", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-062-298"],
          board: resources(),
          deck: ["ogn-162-298", "ogn-095-298", "ogn-219-298"],
        },
      },
      fields,
    );
    const original = game.state.players.p1.deck,
      unit = original[0];
    play(game, "ogn-062-298");
    settle(game);
    game.playerOne.expectFailure({ type: "chooseCards", cards: [original[1]] });
    game.playerOne.chooseCards([unit]);
    expect(game.state.prompt).toMatchObject({ type: "finalizePlay", player: "p1" });
    expect(new Set(game.state.players.p1.deck)).toEqual(new Set(original.slice(1)));
    expect(game.state.pendingPlays?.[0]).toMatchObject({
      energyDiscount: 5,
      original: { zone: "banished" },
    });
    game.playerOne.expectFailure({ type: "play", card: unit });
    game.power("p1", runeIds.body);
    game.playerOne.play(unit);
    expect(game.state.cards[unit]).toMatchObject({ zone: "board", ready: false });
    expect(game.state.players.p1.power.body).toBe(0);
    expect(game.state.players.p1.energy).toBe(0);
  });
  it("Reinforce may decline its selection and recycle every inspected card", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-062-298"], board: resources(), deck: ["ogn-219-298", "ogn-049-298"] } },
      fields,
    );
    const original = game.state.players.p1.deck;
    play(game, "ogn-062-298");
    settle(game);
    expect([...suggestedActions(game.state, "p1")]).toContainEqual({
      type: "chooseCards",
      cards: [],
    });
    game.playerOne.chooseCards([]);
    expect(new Set(game.state.players.p1.deck)).toEqual(new Set(original));
    expect(game.state.pendingPlays ?? []).toEqual([]);
  });
  it("Reinforce's pending play precedes recycle triggers and still pays Energy above the discount", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-062-298"],
          board: [...resources(), { cardId: "ogn-235-298" }],
          deck: ["ogn-088-298", "ogn-095-298"],
        },
      },
      fields,
    );
    const unit = game.state.players.p1.deck[0];
    play(game, "ogn-062-298");
    settle(game);
    game.playerOne.chooseCards([unit]);
    expect(game.state.prompt?.type).toBe("finalizePlay");
    expect(game.state.triggers).toHaveLength(1);
    game.playerOne.expectFailure({ type: "play", card: unit });
    game.energy("p1", 1);
    game.playerOne.expectFailure({ type: "play", card: unit });
    game.energy("p1", 1);
    game.playerOne.play(unit);
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.chooseTargets([[unit]]);
    settle(game);
    expect(game.state.cards[unit].buff).toBe(1);
  });
  it("Reinforce can pay Accelerate on top of its discounted play", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-062-298"], board: resources(), deck: ["ogn-075-298"] } },
      fields,
    );
    const unit = game.state.players.p1.deck[0];
    play(game, "ogn-062-298");
    settle(game);
    game.playerOne.chooseCards([unit]);
    game.energy("p1", 2);
    game.power("p1", runeIds.calm);
    game.playerOne.expectFailure({ type: "play", card: unit, accelerate: true });
    game.energy("p1", 1);
    game.playerOne.play(unit, { accelerate: true });
    expect(game.state.cards[unit].ready).toBe(true);
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.players.p1.power.calm).toBe(0);
  });
  it("Reinforce without a unit recycles its inspected cards without a selection prompt", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-062-298"], board: resources(), deck: ["ogn-095-298", "ogn-050-298"] } },
      fields,
    );
    const original = game.state.players.p1.deck;
    play(game, "ogn-062-298");
    settle(game);
    expect(new Set(game.state.players.p1.deck)).toEqual(new Set(original));
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.pendingPlays ?? []).toEqual([]);
  });
});
