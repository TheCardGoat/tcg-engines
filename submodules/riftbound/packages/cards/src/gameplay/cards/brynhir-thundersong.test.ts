import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Brynhir Thundersong", () => {
  it("prevents opponents from playing cards for the rest of the turn", () => {
    const spell = "ogn-058-298",
      unit = "ogn-219-298";
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-026-298", spell], board: [...resources(), { cardId: unit }] },
        p2: { hand: [spell], board: resources() },
      },
      fields,
    );
    const target = game.id("p1", unit, "board");
    play(game, "ogn-026-298");
    settle(game);
    play(game, spell, [[target]]);
    if (game.state.priority !== "p2") game.pass();
    game.energy("p2", 2);
    const action = {
      type: "play" as const,
      card: game.id("p2", spell, "hand"),
      targets: [[target]],
    };
    game.playerTwo.expectFailure(action);
    settle(game);
    game.playerOne.endTurn();
    game.energy("p2", 2);
    game.act("p2", action);
    settle(game);
    expect(game.state.cards[action.card].zone).toBe("trash");
  });
});
