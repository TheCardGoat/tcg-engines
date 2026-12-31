import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, keyword, might, projectGame } from "../../../../engine/src/index.ts";

import { fields, runes, resources, settle, fund, portal } from "../testing/repeat.ts";

describe("Temporal Portal", () => {
  it("Temporal Portal grants independently payable Repeat instances and consumes them once", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-034-221", "ogn-219-298"],
          board: [
            ...resources(),
            { cardId: "sfd-078-221" },
            { cardId: "sfd-078-221" },
            { cardId: "ogn-219-298" },
          ],
        },
      },
      fields,
    );
    for (const id of game.ids("p1", "sfd-078-221")) portal(game, id);
    const card = game.id("p1", "sfd-034-221"),
      unit = game.id("p1", "ogn-219-298", "board");
    expect(keyword(game.state, game.state.cards[card], "repeat")).toBe(3);
    expect(projectGame(game.state, "p2").players.p1.nextSpellRepeat).toBe(2);
    fund(game, "ogn-219-298");
    game.playerOne.play(game.id("p1", "ogn-219-298", "hand"));
    settle(game);
    expect(game.state.players.p1.nextSpellRepeat).toBe(2);
    game.energy("p1", 8);
    game.playerOne.play(card, { repeat: [0, 1, 2], targets: [[unit], [unit], [unit], [unit]] });
    expect(game.state.players.p1.nextSpellRepeat).toBe(0);
    settle(game);
    expect(might(game.state, game.state.cards[unit])).toBe(12);
  });
  it("Temporal Portal uses printed cost and Find Your Center's reduction applies once", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-047-298"],
          runeDeck: [runes.calm, runes.calm],
          board: [...resources(), { cardId: "sfd-078-221" }],
        },
        p2: { points: 5 },
      },
      fields,
    );
    portal(game, game.id("p1", "sfd-078-221"));
    game.energy("p1", 2);
    const action = { type: "play" as const, card: game.id("p1", "ogn-047-298"), repeat: [0] };
    expect(game.attempt("p1", action)).toMatchObject({ ok: false, state: game.state });
    game.energy("p1", 2);
    game.act("p1", action);
    settle(game);
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.players.p1.hand).toHaveLength(2);
    expect(game.state.players.p1.runeDeck).toHaveLength(1); // Portal recycled its payment rune.
  });
  it("Temporal Portal's unspent grant is consumed by the next spell and expires at end of turn", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-034-221"],
          board: [
            ...resources(),
            { cardId: "sfd-078-221" },
            { cardId: "sfd-078-221" },
            { cardId: "ogn-219-298" },
          ],
        },
      },
      fields,
    );
    const [first, second] = game.ids("p1", "sfd-078-221");
    portal(game, first);
    fund(game, "sfd-034-221");
    game.playerOne.play(game.id("p1", "sfd-034-221"), {
      targets: [[game.id("p1", "ogn-219-298", "board")]],
    });
    settle(game);
    expect(game.state.players.p1.nextSpellRepeat).toBe(0);
    portal(game, second);
    expect(game.state.players.p1.nextSpellRepeat).toBe(1);
    game.playerOne.endTurn();
    settle(game);
    expect(game.state.players.p1.nextSpellRepeat).toBe(0);
  });
});
