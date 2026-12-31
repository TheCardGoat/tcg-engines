import { describe, expect, it } from "vitest";
import { keyword, might } from "../../../../engine/src/index.ts";

import { reaper, fury, calm, setup, settle, attack } from "../testing/vendetta-fury-triggers.ts";

describe("Baccai Reaper", () => {
  it("Baccai Reaper may pay Fury to gain Assault 2", () => {
    const game = setup(reaper),
      id = game.id("p1", reaper, "board");
    const before = might(game.state, game.state.cards[id]);
    attack(game, reaper);
    expect(game.state.prompt?.type).toBe("targets");
    game.power("p1", fury);
    game.playerOne.chooseTargets([], { payCost: true });
    settle(game);
    expect(keyword(game.state, game.state.cards[id], "assault")).toBe(2);
    expect(might(game.state, game.state.cards[id])).toBe(before + 2);
  });
  it("Baccai Reaper may decline its attack payment", () => {
    const game = setup(reaper),
      id = game.id("p1", reaper, "board");
    attack(game, reaper);
    game.playerOne.chooseTargets([], { payCost: false });
    settle(game);
    expect(keyword(game.state, game.state.cards[id], "assault")).toBe(0);
  });
  it("Baccai Reaper rejects another domain for its payment", () => {
    const game = setup(reaper, 0, { board: [{ cardId: calm }] });
    attack(game, reaper);
    game.power("p1", calm);
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [], payCost: true });
  });
});
