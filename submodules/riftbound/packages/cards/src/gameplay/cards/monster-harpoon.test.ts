import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Monster Harpoon", () => {
  it.each([false, true])("deals four damage with a facedown card, otherwise two: %s", (hidden) => {
    const card = "unl-014-219",
      unit = "ogn-219-298",
      enemy = "ogn-088-298",
      facedown = "ogn-168-298";
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [card, ...(hidden ? [facedown] : [])],
          board: [...resources(), { cardId: unit, location: "battlefield:0" }],
        },
        p2: { board: [{ cardId: enemy, location: "battlefield:1" }] },
      },
      fields,
    );
    const target = game.id("p2", enemy);
    if (hidden) {
      game.power("p1", "ogn-007-298");
      game.playerOne.hide(game.id("p1", facedown), "battlefield:0");
    }
    play(game, card, [[target]]);
    settle(game);
    expect(game.state.cards[target].damage).toBe(hidden ? 4 : 2);
  });
});
