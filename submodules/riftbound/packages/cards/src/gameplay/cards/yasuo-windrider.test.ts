import { expectGankingMovement } from "../testing/ganking.ts";
import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, fund } from "../testing/movement.ts";

describe("Yasuo", () => {
  it("moves between battlefields with Ganking", () => expectGankingMovement("ogn-205-298"));
  it("Yasuo scores only on his third move in a turn, including movement from spells", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-173-298", "ogn-173-298"],
          board: [...resources(), { cardId: "ogn-205-298" }],
        },
      },
      fields,
    );
    const yasuo = game.id("p1", "ogn-205-298");
    game.playerOne.move([yasuo], "battlefield:0");
    game.pass();
    game.pass();
    fund(game, "ogn-173-298");
    game.playerOne.play(game.id("p1", "ogn-173-298", "hand"), {
      targets: [[yasuo]],
      destinations: ["battlefield:1"],
    });
    game.resolveChain();
    game.pass();
    game.pass();
    expect(game.state.players.p1.points).toBe(2);
    game.playerOne.move([yasuo], "battlefield:0");
    game.resolveChain();
    game.pass();
    game.pass();
    expect(game.state.players.p1.points).toBe(3);
    fund(game, "ogn-173-298");
    game.playerOne.play(game.id("p1", "ogn-173-298", "hand"), {
      targets: [[yasuo]],
      destinations: ["p1:base"],
    });
    game.resolveChain();
    expect(game.state.players.p1.points).toBe(3);
    expect(game.state.cards[yasuo].movesThisTurn).toBe(4);
  });
});
