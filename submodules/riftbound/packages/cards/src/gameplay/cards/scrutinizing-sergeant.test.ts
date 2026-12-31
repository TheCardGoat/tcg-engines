import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Scrutinizing Sergeant", () => {
  it("gains XP for each friendly unit, including itself", () => {
    const unit = "ogn-219-298";
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["unl-157-219"], board: [...resources(), { cardId: unit }, { cardId: unit }] },
        p2: { board: [{ cardId: unit }] },
      },
      fields,
    );
    play(game, "unl-157-219");
    settle(game);
    expect(game.state.players.p1.xp).toBe(3);
  });
});
