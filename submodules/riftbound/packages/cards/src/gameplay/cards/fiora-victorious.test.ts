import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, might, keyword } from "../../../../engine/src/index.ts";

import { fields, settle } from "../testing/conditional-units.ts";

describe("Fiora", () => {
  const strength = (game: RiftboundTestEngine, id: string) =>
    might(game.state, game.state.cards[id]);
  it("requires Deflect payment when Mighty", () => {
    const rune = "ogn-042-298",
      spell = "ogn-058-298",
      card = "ogn-232-298";
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [spell], board: Array.from({ length: 3 }, () => ({ cardId: rune })) },
        p2: { board: [{ cardId: card, buff: 1 }] },
      },
      fields,
    );
    const target = game.id("p2", card),
      before = strength(game, target);
    game.energy("p1", 2);
    const action = { type: "play" as const, card: game.id("p1", spell), targets: [[target]] };
    game.playerOne.expectFailure(action);
    game.power("p1", rune);
    game.act("p1", action);
    settle(game);
    expect(strength(game, target)).toBe(before + 2);
  });
  it.each([0, 1])(
    "Fiora gains Ganking and Deflect only after becoming Mighty (buff=%i)",
    (buff) => {
      const game = new RiftboundTestEngine(
        { p1: { board: [{ cardId: "ogn-232-298", buff, location: "battlefield:0" }] } },
        fields,
      );
      const fiora = game.id("p1", "ogn-232-298");
      expect(strength(game, fiora)).toBe(4 + buff);
      for (const name of ["ganking", "deflect", "shield"] as const)
        expect(keyword(game.state, game.state.cards[fiora], name)).toBe(buff);
      expect(
        game.attempt("p1", { type: "move", cards: [fiora], destination: "battlefield:1" }).ok,
      ).toBe(!!buff);
    },
  );
  it("Fiora loses her own Shield and the other keywords when her buff is spent while defending", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-207-298"],
          board: [{ cardId: "ogn-232-298", buff: 1, location: "battlefield:0" }],
        },
        p2: { board: [{ cardId: "ogn-049-298" }] },
      },
      fields,
    );
    const fiora = game.id("p1", "ogn-232-298"),
      attacker = game.id("p2", "ogn-049-298");
    game.playerOne.endTurn();
    settle(game);
    game.playerTwo.move([attacker], "battlefield:0");
    expect(strength(game, fiora)).toBe(6);
    game.pass();
    game.playerOne.play(game.id("p1", "ogn-207-298", "hand"), {
      targets: [[attacker]],
      costs: [[fiora]],
    });
    expect(strength(game, fiora)).toBe(4);
    for (const name of ["ganking", "deflect", "shield"] as const)
      expect(keyword(game.state, game.state.cards[fiora], name)).toBe(0);
  });
});
