import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Suave Negotiator", () => {
  it("lets its controller and a chosen opponent each draw", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["rad-099-167"], board: resources() } },
      fields,
    );
    const ownTop = game.state.players.p1.deck[0],
      enemyTop = game.state.players.p2.deck[0];
    play(game, "rad-099-167");
    game.playerOne.chooseTargets([["p2"]]);
    settle(game);
    expect(game.state.players.p1.hand).toEqual([ownTop]);
    expect(game.state.players.p2.hand).toEqual([enemyTop]);
  });
});
