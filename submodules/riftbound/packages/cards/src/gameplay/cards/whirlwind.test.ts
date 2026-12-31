import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, play, settle } from "../testing/resolution-selection.ts";

describe("Whirlwind", () => {
  it("requires four Energy and one Chaos Power (OGN 187/298)", () => {
    const id = "ogn-187-298";
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [id], board: Array.from({ length: 5 }, () => ({ cardId: "ogn-166-298" })) },
      },
      fields,
    );
    game.energy("p1", 3);
    game.power("p1", "ogn-166-298", 1);
    const card = game.id("p1", id, "hand");
    game.expectFailure("p1", { type: "play", card, targets: [] }, /energy|pay/i);
    game.energy("p1", 1);
    game.playerOne.play(card, { targets: [] });
    expect(game.state.players.p1.hand).not.toContain(card);
  });

  it("Whirlwind lets the next player return either side's unit, then offers the remaining units", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-187-298"], board: [...resources(), { cardId: "ogn-219-298" }] },
        p2: { board: [{ cardId: "ogn-013-298" }] },
      },
      fields,
    );
    const own = game.id("p1", "ogn-219-298", "board"),
      enemy = game.id("p2", "ogn-013-298");
    play(game, "ogn-187-298");
    settle(game);
    expect(game.state.prompt).toMatchObject({
      type: "selectCards",
      player: "p2",
      options: [own, enemy],
      min: 0,
    });
    game.playerTwo.chooseCards([own]);
    expect(game.state.players.p1.hand).toContain(own);
    expect(game.state.prompt).toMatchObject({
      type: "selectCards",
      player: "p1",
      options: [enemy],
    });
    game.playerOne.chooseCards([enemy]);
    expect(game.state.players.p2.hand).toContain(enemy);
  });
});
