import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, projectGame } from "../../../../engine/src/index.ts";

import { fields, runeIds, resources, play, settle } from "../testing/deck-inspection.ts";

describe("Promising Future", () => {
  it("Promising Future has private choices by each player, then opponent-first pending plays", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-115-298"], board: resources(), deck: ["ogn-219-298", "ogn-049-298"] },
        p2: { board: resources(), deck: ["ogn-162-298", "ogn-219-298"] },
      },
      fields,
    );
    const first = game.state.players.p1.deck[0],
      second = game.state.players.p2.deck[0];
    play(game, "ogn-115-298");
    settle(game);
    expect(game.state.prompt).toMatchObject({ type: "inspectDeck", player: "p1" });
    game.playerOne.chooseCards([first]);
    expect(game.state.cards[first].zone).toBe("banished");
    expect(game.state.pendingPlays ?? []).toEqual([]);
    expect(game.state.prompt).toMatchObject({ type: "inspectDeck", player: "p2" });
    expect(projectGame(game.state, "p1").choiceCards).toBeUndefined();
    game.playerTwo.chooseCards([second]);
    expect(game.state.pendingPlays?.map((p) => p.controller)).toEqual(["p2", "p1"]);
    game.playerOne.expectFailure({ type: "play", card: first });
    game.playerTwo.expectFailure({ type: "play", card: second });
    game.power("p2", runeIds.body);
    game.playerTwo.play(second);
    expect(game.state.prompt).toMatchObject({ type: "finalizePlay", player: "p1" });
    game.playerOne.play(first);
    expect(game.state.cards[first].zone).toBe("board");
    expect(game.state.cards[second].zone).toBe("board");
    expect(game.state.pendingPlays).toEqual([]);
  });
  it("Promising Future waits for both inspections before finalizing recycle triggers ahead of its plays", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-115-298"],
          board: [...resources(), { cardId: "ogn-235-298" }],
          deck: ["ogn-219-298", "ogn-049-298"],
        },
        p2: { deck: ["ogn-219-298", "ogn-049-298"] },
      },
      fields,
    );
    const first = game.state.players.p1.deck[0],
      second = game.state.players.p2.deck[0];
    play(game, "ogn-115-298");
    settle(game);
    game.playerOne.chooseCards([first]);
    expect(game.state.prompt).toMatchObject({ type: "inspectDeck", player: "p2" });
    expect(game.state.triggers).toHaveLength(1);
    game.playerTwo.chooseCards([second]);
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [[first]] });
    game.playerOne.chooseTargets([[game.id("p1", "ogn-235-298")]]);
    expect(game.state.prompt).toMatchObject({ type: "finalizePlay", player: "p2" });
    game.playerTwo.play(second);
    game.playerOne.play(first);
    settle(game);
    expect(game.state.cards[first].buff).toBe(0);
    expect(game.state.cards[game.id("p1", "ogn-235-298")].buff).toBe(1);
  });
});
