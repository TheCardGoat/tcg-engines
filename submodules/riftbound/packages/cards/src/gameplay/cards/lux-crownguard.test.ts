import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
import { fields, settle } from "../testing/triggers.ts";
describe("Lux, Crownguard", () => {
  it("exhausts for Energy that can pay for spells but not units", () => {
    const card = "ogs-014-024",
      spell = "ogn-058-298",
      unit = "ogn-219-298";
    const game = new RiftboundTestEngine(
      { p1: { legend: card, hand: [spell, unit], board: [{ cardId: unit }] } },
      fields,
    );
    const legend = game.id("p1", card),
      target = game.id("p1", unit, "board"),
      before = might(game.state, game.state.cards[target]);
    game.playerOne.activate(legend, 0);
    game.playerOne.expectFailure({ type: "play", card: game.id("p1", unit, "hand") });
    game.playerOne.play(game.id("p1", spell), { targets: [[target]] });
    settle(game);
    expect(game.state.cards[legend].ready).toBe(false);
    expect(might(game.state, game.state.cards[target])).toBe(before + 2);
  });
});
