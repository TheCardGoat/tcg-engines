import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, play } from "../testing/triggers.ts";
describe("Rune Prison", () => {
  it("stuns a chosen unit so it cannot deal combat damage", () => {
    const recruit = "ogn-271-298",
      enemyCard = "ogn-219-298";
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-050-298"], board: [...resources(), { cardId: recruit }] },
        p2: { board: [{ cardId: enemyCard, location: "battlefield:0" }] },
      },
      fields,
    );
    const attacker = game.id("p1", recruit, "board"),
      enemy = game.id("p2", enemyCard, "board");
    play(game, "ogn-050-298", [[enemy]]);
    game.resolveChain();
    game.playerOne.move([attacker], "battlefield:0");
    game.pass();
    game.pass();
    game.playerOne.assignDamage([enemy]);
    expect(game.state.prompt).toMatchObject({ type: "damage", player: "p2", amount: 0 });
  });
});
