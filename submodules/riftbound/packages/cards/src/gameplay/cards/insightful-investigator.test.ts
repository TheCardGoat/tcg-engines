import { describe, expect, it } from "vitest";

import { applyAction, suggestedActions, projectGame } from "../../../../engine/src/index.ts";

import {
  investigator,
  small,
  big,
  retreat,
  discipline,
  setup,
  fund,
  settle,
  cast,
} from "../testing/xp-abilities.ts";

describe("Insightful Investigator", () => {
  function inspect(xp = 2) {
    const game = setup({ hand: [investigator], xp }, { hand: [small, discipline], deck: [big] });
    cast(game, investigator);
    game.playerOne.chooseTargets([["p2"]]);
    settle(game);
    return game;
  }
  it("reveals the opponent's hand before asking for XP, even if declined", () => {
    const game = inspect();
    expect(game.state.prompt).toMatchObject({ type: "effectPayment", xpCost: 2 });
    const hand = game.state.players.p2.hand;
    expect(
      projectGame(game.state, "p1")
        .events.filter((e) => e.type === "revealed")
        .map((e) => e.card),
    ).toEqual(hand);
    game.playerOne.payEffect(false);
    settle(game);
    expect(game.state.players.p1.xp).toBe(2);
    expect(game.state.players.p2.hand).toEqual(hand);
    expect(game.state.players.p2.deck).toHaveLength(1);
  });
  it("spends XP during resolution, then chooses a revealed card to discard and replaces it", () => {
    const game = inspect();
    const discarded = game.id("p2", discipline);
    game.playerOne.payEffect(true);
    expect(game.state.players.p1.xp).toBe(0);
    expect(game.state.prompt).toMatchObject({ type: "selectCards", player: "p1", public: true });
    game.playerOne.chooseCards([discarded]);
    settle(game);
    expect(game.state.cards[discarded].zone).toBe("trash");
    expect(game.state.players.p2.hand).toHaveLength(2);
    expect(game.state.players.p2.hand).toContain(game.id("p2", big));
    expect(game.state.events.filter((e) => e.type === "revealed")).toHaveLength(2);
  });
  it("rejects an unaffordable payment atomically and suggests declining", () => {
    const game = inspect(1),
      before = game.state;
    game.playerOne.expectFailure({ type: "payEffect", pay: true });
    expect(game.state).toEqual(before);
    const actions = [...suggestedActions(game.state, "p1")];
    expect(actions).toContainEqual({ type: "payEffect", pay: false });
    expect(actions).not.toContainEqual({ type: "payEffect", pay: true });
  });
  it("resumes the XP payment from JSON without changing whose hand is chosen", () => {
    const game = inspect();
    const result = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", {
      type: "payEffect",
      pay: true,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.error);
    expect(result.state.players.p1.xp).toBe(0);
    expect(result.state.prompt).toMatchObject({
      type: "selectCards",
      options: game.state.players.p2.hand,
    });
  });
  it("retains its play trigger if the Investigator is returned first", () => {
    const game = setup({ hand: [investigator, retreat], xp: 2 }, { hand: [small] });
    fund(game, investigator);
    game.playerOne.play(game.id("p1", investigator));
    game.playerOne.chooseTargets([["p2"]]);
    cast(game, retreat, [[game.id("p1", investigator)]]);
    expect(game.state.cards[game.id("p1", investigator)].zone).toBe("hand");
    expect(game.state.prompt?.type).toBe("effectPayment");
    game.playerOne.payEffect(true);
    game.playerOne.chooseCards([game.id("p2", small)]);
    settle(game);
    expect(game.state.players.p1.xp).toBe(0);
  });
});
