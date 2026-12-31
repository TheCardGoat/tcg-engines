import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";

import { fields, resources, fund } from "../testing/linked-effects.ts";

describe("Caitlyn", () => {
  it("Caitlyn can activate only at a battlefield and reads Might when her ability resolves", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: "ogn-068-298" }] },
        p2: {
          hand: ["ogn-095-298"],
          board: [...resources(), { cardId: "ogn-088-298", location: "battlefield:1" }],
        },
      },
      fields,
    );
    const caitlyn = game.id("p1", "ogn-068-298"),
      enemy = game.id("p2", "ogn-088-298");
    const action = { type: "activate" as const, card: caitlyn, ability: 0, targets: [[enemy]] };
    game.playerOne.expectFailure(action);
    game.playerOne.move([caitlyn], "battlefield:0");
    game.pass();
    game.pass();
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    game.resolveChain();
    game.act("p1", action);
    game.pass();
    fund(game, "ogn-095-298", "p2");
    game.playerTwo.play(game.id("p2", "ogn-095-298"), { targets: [[caitlyn]] });
    game.resolveChain();
    expect(game.state.cards[enemy].damage).toBe(might(game.state, game.state.cards[caitlyn]));
  });
  it.each([false, true])(
    "Caitlyn's Backline and optional Tank requirement allow only legal orders (Tank=%s)",
    (tank) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            hand: tank ? ["ogn-057-298"] : [],
            board: [...resources(), { cardId: "ogn-088-298" }],
          },
          p2: {
            board: [
              { cardId: "ogn-068-298", location: "battlefield:0" },
              { cardId: "ogn-219-298", location: "battlefield:0" },
              { cardId: "ogn-052-298", location: "battlefield:0" },
            ],
          },
        },
        fields,
      );
      const caitlyn = game.id("p2", "ogn-068-298"),
        first = game.id("p2", "ogn-219-298", "board"),
        second = game.id("p2", "ogn-052-298");
      if (tank) {
        fund(game, "ogn-057-298");
        game.playerOne.play(game.id("p1", "ogn-057-298"), { targets: [[caitlyn]] });
        game.resolveChain();
      }
      game.playerOne.move([game.id("p1", "ogn-088-298")], "battlefield:0");
      game.pass();
      game.pass();
      expect(game.attempt("p1", { type: "assignDamage", order: [caitlyn, first, second] }).ok).toBe(
        tank,
      );
      game.playerOne.expectFailure({ type: "assignDamage", order: [first, caitlyn, second] });
      expect(game.attempt("p1", { type: "assignDamage", order: [first, second, caitlyn] }).ok).toBe(
        true,
      );
    },
  );
});
