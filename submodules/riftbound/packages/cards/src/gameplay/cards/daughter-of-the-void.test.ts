import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, settle } from "../testing/triggers.ts";
describe("Daughter of the Void", () => {
  it("exhausts for Power that can pay for a spell but not a unit", () => {
    const legend = "ogn-247-298",
      rune = "ogn-089-298",
      spell = "ogn-043-298",
      unit = "ogn-194-298",
      enemy = "ogn-219-298";
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend,
          hand: [spell, unit],
          board: Array.from({ length: 4 }, () => ({ cardId: rune })),
        },
        p2: { board: [{ cardId: enemy }] },
      },
      fields,
    );
    game.energy("p1", 4);
    const source = game.id("p1", legend),
      target = game.id("p2", enemy);
    game.playerOne.activate(source, 0);
    expect(game.state.cards[source].ready).toBe(false);
    game.playerOne.expectFailure({ type: "play", card: game.id("p1", unit) });
    game.playerOne.play(game.id("p1", spell), {
      targets: [[target]],
      destinations: ["battlefield:0"],
    });
    settle(game);
    expect(game.state.cards[target].location).toBe("battlefield:0");
  });
});
