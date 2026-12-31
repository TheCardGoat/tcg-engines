import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Demacian Diplomat", () => {
  it("gains one XP when played", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["unl-092-219"], board: resources() } },
      fields,
    );
    play(game, "unl-092-219");
    settle(game);
    expect(game.state.players.p1.xp).toBe(1);
  });
});
