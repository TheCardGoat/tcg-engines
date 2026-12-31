import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, suggestedActions } from "../../../../engine/src/index.ts";

import { fields, resources, fund, play } from "../testing/permissions.ts";

describe("Kayn", () => {
  it("Kayn becomes immune after his second move and may be omitted from damage assignment", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-173-298", "ogn-043-298", "ogn-009-298"],
          board: [
            ...resources(),
            { cardId: "ogn-189-298" },
            { cardId: "ogn-219-298", location: "battlefield:0" },
          ],
        },
        p2: { hand: ["ogn-009-298"], board: [...resources(), { cardId: "ogn-088-298" }] },
      },
      fields,
    );
    const kayn = game.id("p1", "ogn-189-298"),
      ally = game.id("p1", "ogn-219-298", "board"),
      enemy = game.id("p2", "ogn-088-298");
    game.playerOne.move([kayn], "battlefield:1");
    game.pass();
    game.pass();
    fund(game, "ogn-173-298");
    game.playerOne.play(game.id("p1", "ogn-173-298"), {
      targets: [[kayn]],
      destinations: ["battlefield:0"],
    });
    game.resolveChain();
    play(game, "ogn-009-298", [[kayn]]);
    game.resolveChain();
    expect(game.state.cards[kayn].damage).toBe(0);
    fund(game, "ogn-043-298");
    game.playerOne.play(game.id("p1", "ogn-043-298"), {
      targets: [[enemy]],
      destinations: ["battlefield:0"],
    });
    game.resolveChain();
    game.pass();
    game.pass();
    expect([...suggestedActions(game.state, "p2")]).toContainEqual({
      type: "assignDamage",
      order: [ally],
    });
    game.playerTwo.expectFailure({ type: "assignDamage", order: [] });
    game.playerTwo.assignDamage([ally]);
    expect(game.state.showdown?.assignments.p2).toEqual({ [ally]: 8 });
    game.playerOne.assignDamage([enemy]);
    expect(game.state.cards[kayn].zone).toBe("board");
    expect(game.state.cards[ally].zone).toBe("trash");
    expect(game.state.cards[enemy].zone).toBe("trash");
    game.playerOne.endTurn();
    play(game, "ogn-009-298", [[kayn]], "p2");
    game.resolveChain();
    expect(game.state.cards[kayn].damage).toBe(3);
  });
});
