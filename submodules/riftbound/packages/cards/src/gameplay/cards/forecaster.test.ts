import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, settle, play, keepPrediction } from "../testing/mech-tags.ts";

describe("Forecaster", () => {
  it("Forecaster grants itself Vision and gives an entering Mech a separate predict trigger", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["sfd-065-221", "sfd-062-221"], board: resources() } },
      fields,
    );
    play(game, "sfd-065-221");
    keepPrediction(game);
    play(game, "sfd-062-221");
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.chooseTargets([[game.id("p1", "sfd-065-221")]]);
    settle(game);
    keepPrediction(game);
    expect(game.state.cards[game.id("p1", "sfd-065-221")].ready).toBe(true);
    expect(game.state.chain).toHaveLength(0);
  });
});
