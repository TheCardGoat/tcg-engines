import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";

import { fields, mech, resources, settle, play, expectTokens } from "../testing/rule-tokens.ts";

describe("Rumble", () => {
  it("Rumble's Might grant stacks on all friendly Mechs including itself and updates after return", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-104-298"],
          board: [
            ...resources(),
            { cardId: "sfd-089-221" },
            { cardId: "sfd-089a-221" },
            { cardId: mech },
            { cardId: "ogn-219-298" },
          ],
        },
        p2: { board: [{ cardId: mech }] },
      },
      fields,
    );
    const rumble = game.id("p1", "sfd-089-221"),
      token = game.id("p1", mech),
      plain = game.id("p1", "ogn-219-298", "board"),
      enemy = game.id("p2", mech);
    expect(might(game.state, game.state.cards[rumble])).toBe(6);
    expect(might(game.state, game.state.cards[token])).toBe(5);
    expect(might(game.state, game.state.cards[plain])).toBe(4);
    expect(might(game.state, game.state.cards[enemy])).toBe(3);
    play(game, "ogn-104-298", [[rumble]]);
    expect(might(game.state, game.state.cards[rumble])).toBe(4);
    expect(might(game.state, game.state.cards[token])).toBe(4);
  });
  it("Rumble plays a Mech in its base when holding, not for a Rumble in base", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [{ cardId: "sfd-089-221", location: "battlefield:0" }, { cardId: "sfd-089a-221" }],
        },
      },
      fields,
    );
    game.playerOne.endTurn();
    settle(game);
    game.playerTwo.endTurn();
    settle(game);
    const [token] = expectTokens(game, mech, 1);
    expect(might(game.state, game.state.cards[token])).toBe(5);
  });
});
