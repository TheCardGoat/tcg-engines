import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, settle } from "../testing/triggers.ts";
describe("Pitiless Stalker", () => {
  it("exhausts to stun an enemy and stop its combat damage", () => {
    const card = "rad-104-167",
      unit = "ogn-271-298",
      enemy = "ogn-219-298";
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: card }, { cardId: unit }] },
        p2: { board: [{ cardId: enemy, location: "battlefield:0" }] },
      },
      fields,
    );
    const stalker = game.id("p1", card),
      target = game.id("p2", enemy);
    game.playerOne.activate(stalker, 0, { targets: [[target]] });
    settle(game);
    expect(game.state.cards[stalker].ready).toBe(false);
    game.playerOne.move([game.id("p1", unit)], "battlefield:0");
    game.pass();
    game.pass();
    game.playerOne.assignDamage([target]);
    expect(game.state.prompt).toMatchObject({ type: "damage", player: "p2", amount: 0 });
  });
});
