import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, settle, play, gold } from "../testing/gold-tokens.ts";

describe("Chemtech Cask", () => {
  it("Chemtech Cask does not trigger on its controller's turn", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-095-298"],
          board: [...resources(), { cardId: "sfd-063-221" }, { cardId: "ogn-219-298" }],
        },
      },
      fields,
    );
    play(game, "ogn-095-298", [[game.id("p1", "ogn-219-298", "board")]]);
    gold(game, 0);
    expect(game.state.prompt).toBeUndefined();
  });
  it("Chemtech Cask can decline one opponent-turn spell, then exhaust to pay for the next", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-095-298", "ogn-095-298"],
          board: [
            ...resources(),
            { cardId: "sfd-063-221" },
            { cardId: "ogn-219-298", location: "battlefield:0" },
          ],
        },
        p2: { board: [{ cardId: "ogn-088-298" }] },
      },
      fields,
    );
    const cask = game.id("p1", "sfd-063-221"),
      enemy = game.id("p2", "ogn-088-298");
    game.playerOne.endTurn();
    settle(game);
    game.playerTwo.move([enemy], "battlefield:0");
    game.pass();
    play(game, "ogn-095-298", [[enemy]]);
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.chooseTargets([], { payCost: false });
    settle(game);
    expect(game.state.cards[cask].ready).toBe(true);
    gold(game, 0);
    if (game.state.priority !== "p1") game.pass();
    play(game, "ogn-095-298", [[enemy]]);
    game.playerOne.chooseTargets([], { payCost: true });
    expect(game.state.cards[cask].ready).toBe(false);
    settle(game);
    gold(game, 1);
  });
});
