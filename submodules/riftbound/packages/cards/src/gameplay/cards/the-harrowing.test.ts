import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, runeIds, resources, fund, settle } from "../testing/limited-play.ts";

describe("Harrowing", () => {
  it("Harrowing chooses its trash target before reactions, then ignores only the unit's Energy cost", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-198-298"], trash: ["ogn-162-298"], board: resources() } },
      fields,
    );
    const unit = game.id("p1", "ogn-162-298", "trash");
    fund(game, "ogn-198-298");
    game.playerOne.expectFailure({ type: "play", card: game.id("p1", "ogn-198-298") });
    game.playerOne.play(game.id("p1", "ogn-198-298"), { targets: [[unit]] });
    settle(game);
    const before = game.state;
    game.playerOne.expectFailure({ type: "play", card: unit });
    expect(game.state).toEqual(before);
    game.power("p1", runeIds.body, 1);
    expect(game.state.prompt?.type).toBe("finalizePlay");
    game.playerOne.play(unit);
    expect(game.state.cards[unit]).toMatchObject({ zone: "board", ready: false });
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.players.p1.power.body).toBe(0);
  });
});
