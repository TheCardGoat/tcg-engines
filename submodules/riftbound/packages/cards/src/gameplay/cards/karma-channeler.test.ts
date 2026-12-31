import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, projectGame } from "../../../../engine/src/index.ts";

import { rune, runes, fields } from "../testing/battlefields.ts";

describe("Karma", () => {
  it("Karma observes cost recycling once, but does not observe rune resource actions", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          trash: ["ogn-219-298", "ogn-049-298", "ogn-052-298"],
          board: [...runes(2), { cardId: "ogn-099-298" }, { cardId: "ogn-235-298" }],
        },
      },
      fields,
    );
    game.energy("p1", 1);
    game.playerOne.rune(game.id("p1", rune, "board"), "power");
    expect(game.state.prompt).toBeUndefined();
    game.playerOne.activate(game.id("p1", "ogn-099-298"), 0, {
      costs: [game.state.players.p1.trash],
    });
    expect(game.state.prompt).toMatchObject({ type: "targets" });
    expect(game.state.triggers).toHaveLength(1);
    game.playerOne.chooseTargets([[game.id("p1", "ogn-235-298")]]);
    game.resolveChain();
    expect(game.state.players.p1.hand).toHaveLength(1);
  });
  it("Karma observes her own Vision recycling without exposing the private top-card identity", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-235-298"], board: [...runes(6), { cardId: "ogn-214-298" }] } },
      fields,
    );
    game.energy("p1", 6);
    game.power("p1", "ogn-214-298");
    const karma = game.id("p1", "ogn-235-298");
    game.playerOne.play(karma);
    game.resolveChain();
    const top = game.state.players.p1.deck[0];
    game.playerOne.chooseCards([top]);
    game.playerOne.chooseTargets([[karma]]);
    expect(JSON.stringify(projectGame(game.state, "p2"))).not.toContain(`"${top}"`);
    game.resolveChain();
    expect(game.state.cards[karma].buff).toBe(1);
    expect(game.state.players.p1.deck.at(-1)).toBe(top);
  });
});
