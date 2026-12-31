import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, runeIds, resources, fund, play, settle } from "../testing/target-groups.ts";

describe("Facebreaker", () => {
  it("can be revealed from Hidden to stop both units dealing combat damage", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-220-298"],
          board: [...resources(), { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
        p2: { board: [{ cardId: "ogn-219-298" }] },
      },
      fields,
    );
    const card = game.id("p1", "ogn-220-298", "hand"),
      ally = game.id("p1", "ogn-219-298", "board"),
      enemy = game.id("p2", "ogn-219-298", "board");
    game.power("p1", runeIds.order);
    game.playerOne.hide(card, "battlefield:0");
    game.playerOne.endTurn();
    game.playerTwo.move([enemy], "battlefield:0");
    if (game.state.priority !== "p1") game.pass();
    game.playerOne.play(card, { targets: [[ally], [enemy]] });
    settle(game);
    game.pass();
    game.pass();
    expect(game.state.prompt).toMatchObject({ type: "damage", player: "p2", amount: 0 });
    game.playerTwo.assignDamage([ally]);
    expect(game.state.prompt).toMatchObject({ type: "damage", player: "p1", amount: 0 });
  });
  it("Facebreaker rejects friendly and enemy targets at different battlefields", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-220-298"],
          board: [...resources(), { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
        p2: { board: [{ cardId: "ogn-219-298", location: "battlefield:1" }] },
      },
      fields,
    );
    fund(game, "ogn-220-298");
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", "ogn-220-298"),
      targets: [[game.id("p1", "ogn-219-298", "board")], [game.id("p2", "ogn-219-298")]],
    });
  });
  it("Facebreaker stuns both sides of a combat at the same battlefield", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-220-298"], board: [...resources(), { cardId: "ogn-219-298" }] },
        p2: { board: [{ cardId: "ogn-219-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const ally = game.id("p1", "ogn-219-298", "board"),
      enemy = game.id("p2", "ogn-219-298");
    game.playerOne.move([ally], "battlefield:0");
    play(game, "ogn-220-298", [[ally], [enemy]]);
    settle(game);
    expect(game.state.cards[ally].stunned).toBe(true);
    expect(game.state.cards[enemy].stunned).toBe(true);
  });
  it("Facebreaker still stuns the remaining legal target when the other is returned", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-220-298", "ogn-104-298"],
          board: [...resources(), { cardId: "ogn-219-298" }],
        },
        p2: { board: [{ cardId: "ogn-219-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const ally = game.id("p1", "ogn-219-298", "board"),
      enemy = game.id("p2", "ogn-219-298");
    game.playerOne.move([ally], "battlefield:0");
    play(game, "ogn-220-298", [[ally], [enemy]]);
    play(game, "ogn-104-298", [[ally]]);
    settle(game);
    expect(game.state.cards[ally].zone).toBe("hand");
    expect(game.state.cards[enemy].stunned).toBe(true);
    expect(game.state.prompt).toBeUndefined();
  });
});
