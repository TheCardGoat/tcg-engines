import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, settle } from "../testing/triggers.ts";
describe("Sudden Storm", () => {
  it("plays from Hidden and deals four to an attacker", () => {
    const card = "sfd-017-221",
      unit = "ogn-219-298",
      enemy = "ogn-088-298";
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [card], board: [...resources(), { cardId: unit, location: "battlefield:0" }] },
        p2: { board: [{ cardId: enemy }] },
      },
      fields,
    );
    const spell = game.id("p1", card),
      attacker = game.id("p2", enemy);
    game.power("p1", "ogn-007-298");
    game.playerOne.hide(spell, "battlefield:0");
    game.playerOne.endTurn();
    game.playerTwo.move([attacker], "battlefield:0");
    game.pass();
    game.playerOne.play(spell, { targets: [[attacker]] });
    settle(game);
    expect(game.state.cards[attacker].damage).toBe(4);
  });
});
