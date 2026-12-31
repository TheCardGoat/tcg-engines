import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
import { fields, settle } from "../testing/triggers.ts";
describe("Leona, Determined", () => {
  it("gains Shield while defending", () => {
    const card = "ogn-238-298",
      enemy = "ogn-088-298";
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: enemy }] },
        p2: { board: [{ cardId: card, location: "battlefield:0" }] },
      },
      fields,
    );
    const leona = game.id("p2", card),
      before = might(game.state, game.state.cards[leona]);
    game.playerOne.move([game.id("p1", enemy)], "battlefield:0");
    expect(might(game.state, game.state.cards[leona])).toBe(before + 1);
  });
  it("stuns a chosen enemy on attack, preventing its combat damage", () => {
    const card = "ogn-238-298",
      enemy = "ogn-219-298";
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: card }] },
        p2: { board: [{ cardId: enemy, location: "battlefield:0" }] },
      },
      fields,
    );
    const leona = game.id("p1", card),
      target = game.id("p2", enemy);
    game.playerOne.move([leona], "battlefield:0");
    game.playerOne.chooseTargets([[target]]);
    settle(game);
    game.pass();
    game.pass();
    game.playerOne.assignDamage([target]);
    expect(game.state.prompt).toMatchObject({ type: "damage", player: "p2", amount: 0 });
  });
});
