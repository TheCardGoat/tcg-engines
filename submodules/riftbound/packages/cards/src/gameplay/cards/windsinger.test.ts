import { describe, expect, it } from "vitest";

import { applyAction } from "../../../../engine/src/index.ts";

import {
  card,
  unit,
  small,
  runes,
  setup,
  settle,
  start,
  playUnit,
  choose,
} from "../testing/spiritforged-units.ts";

describe("Windsinger", () => {
  it("Windsinger chooses any other battlefield unit of Might 3 or less", () => {
    const game = setup(
      { hand: [card(138)], board: [{ cardId: small, location: "battlefield:0" }] },
      { board: [{ cardId: small }, { cardId: unit, location: "battlefield:1" }] },
    );
    const id = playUnit(game, 138),
      target = game.id("p1", small);
    for (const target of [id, game.id("p2", small), game.id("p2", unit)])
      game.playerOne.expectFailure({ type: "chooseTargets", targets: [[target]] });
    choose(game, [[target]]);
    expect(game.state.cards[target].zone).toBe("hand");
  });
  it("Windsinger rechecks Might after a response and preserves JSON continuation", () => {
    const game = setup(
      { hand: [card(138)] },
      { hand: ["ogn-058-298"], board: [{ cardId: small, location: "battlefield:0" }] },
    );
    playUnit(game, 138);
    const target = game.id("p2", small);
    game.playerOne.chooseTargets([[target]]);
    start(game, "ogn-058-298", [[target]], "p2");
    const state = game.state,
      action = { type: "pass" as const };
    const replay = applyAction(JSON.parse(JSON.stringify(state)), state.priority, action);
    game.pass();
    expect(replay.ok).toBe(true);
    if (replay.ok)
      expect(JSON.parse(JSON.stringify(replay.state))).toEqual(
        JSON.parse(JSON.stringify(game.state)),
      );
    settle(game);
    expect(game.state.cards[target].zone).toBe("board");
  });
  it("Windsinger's Hidden play effect is restricted to that battlefield", () => {
    const game = setup(
      { hand: [card(138)], board: [{ cardId: small, location: "battlefield:0" }] },
      { board: [{ cardId: "ogn-271-298" }, { cardId: small, location: "battlefield:1" }] },
    );
    const id = game.id("p1", card(138));
    game.power("p1", runes.chaos);
    game.playerOne.hide(id, "battlefield:0");
    game.playerOne.endTurn();
    settle(game);
    const target = game.id("p2", "ogn-271-298");
    game.playerTwo.move([target], "battlefield:0");
    game.pass();
    game.playerOne.play(id);
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [[game.id("p2", small)]] });
    choose(game, [[target]]);
    expect(game.state.cards[target].zone).toBe("removed");
  });
});
