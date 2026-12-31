import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { runeIds, resources, play, settle } from "../testing/delayed-effects.ts";

describe("Targon's Peak", () => {
  it("Targon's Peak chooses runes at end of turn and survives losing the battlefield", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-104-298"],
          board: [...resources(), { cardId: "ogn-219-298" }],
          runeDeck: [runeIds.body],
        },
      },
      ["ogn-289-298", "ogn-297-298"],
    );
    const unit = game.id("p1", "ogn-219-298", "board");
    game.playerOne.move([unit], "battlefield:0");
    game.pass();
    game.pass();
    settle(game);
    expect(game.state.delayedTriggers).toHaveLength(1);
    expect(game.state.prompt).toBeUndefined();
    play(game, "ogn-104-298", [[unit]]);
    settle(game);
    expect(game.state.battlefields[0].controller).toBeUndefined();
    const newRune = game
      .ids("p1", runeIds.body, "board")
      .find((id) => !game.state.cards[id].ready)!;
    expect(newRune).toBeDefined();
    game.playerOne.endTurn();
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.chooseTargets([[newRune]]);
    settle(game);
    expect(game.state.cards[newRune].ready).toBe(true);
    expect(game.state.turnPlayer).toBe("p2");
    expect(game.state.delayedTriggers).toEqual([]);
  });
  it("Targon's Peak permits choosing no runes or enemy runes, but rejects more than two", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [...resources(), { cardId: "ogn-219-298" }] },
        p2: { board: [{ cardId: runeIds.body }] },
      },
      ["ogn-289-298", "ogn-297-298"],
    );
    game.playerOne.move([game.id("p1", "ogn-219-298", "board")], "battlefield:0");
    game.pass();
    game.pass();
    settle(game);
    game.playerOne.endTurn();
    game.playerOne.expectFailure({
      type: "chooseTargets",
      targets: [game.ids("p1", runeIds.body, "board").slice(0, 3)],
    });
    expect(
      game.attempt("p1", { type: "chooseTargets", targets: [[game.id("p2", runeIds.body)]] }).ok,
    ).toBe(true);
    game.playerOne.chooseTargets([[]]);
    settle(game);
    expect(game.state.turnPlayer).toBe("p2");
  });
});
