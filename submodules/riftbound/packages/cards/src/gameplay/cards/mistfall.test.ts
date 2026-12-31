import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, runeIds, resources, settle } from "../testing/triggers.ts";

describe("Mistfall", () => {
  it("Mistfall pays power and exhausts before its ready effect can resolve", () => {
    const game = new RiftboundTestEngine(
      { p1: { board: [...resources(), { cardId: "ogn-152-298" }, { cardId: "ogn-078-298" }] } },
      fields,
    );
    const lee = game.id("p1", "ogn-078-298"),
      gear = game.id("p1", "ogn-152-298");
    game.playerOne.activate(lee, 0);
    settle(game);
    expect(game.state.prompt).toMatchObject({ type: "targets" });
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [] });
    expect(game.state.cards[gear].ready).toBe(true);
    game.power("p1", runeIds.body);
    game.playerOne.chooseTargets([], { power: ["body"] });
    expect(game.state.cards[gear].ready).toBe(false);
    expect(game.state.cards[lee].ready).toBe(false);
    settle(game);
    expect(game.state.cards[lee].ready).toBe(true);
    game.playerOne.activate(lee, 0);
    settle(game);
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [] });
    game.playerOne.chooseTargets([], { payCost: false });
    expect(game.state.cards[lee]).toMatchObject({ ready: false, buff: 2 });
  });
});
