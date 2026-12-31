import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Bilgewater Tracker", () => {
  it("deals one damage to each of two chosen units", () => {
    const unit = "ogn-219-298";
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["rad-003-167"], board: [...resources(), { cardId: unit }] },
        p2: { board: [{ cardId: unit }] },
      },
      fields,
    );
    const targets = [game.id("p1", unit, "board"), game.id("p2", unit, "board")];
    play(game, "rad-003-167");
    game.playerOne.chooseTargets([targets]);
    settle(game);
    for (const target of targets) expect(game.state.cards[target].damage).toBe(1);
  });
});
