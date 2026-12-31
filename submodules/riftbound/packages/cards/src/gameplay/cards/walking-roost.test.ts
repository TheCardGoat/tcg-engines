import { expectDeflectPayment } from "../testing/keywords.ts";
import { describe, expect, it } from "vitest";

import {
  applyAction,
  projectGame,
  suggestedActions,
  keyword,
} from "../../../../engine/src/index.ts";

import { roost, unit, bird, setup, cast, place } from "../testing/token-locations.ts";

describe("the opponent controls", () => {
  it("the opponent controls the location choice and owns the exhausted Deflect Bird", () => {
    const game = setup(
      { hand: [roost], board: [{ cardId: unit, location: "battlefield:0" }] },
      { board: [{ cardId: unit, location: "battlefield:1" }] },
    );
    cast(game, roost);
    expect(game.state.prompt).toMatchObject({
      type: "token",
      player: "p2",
      locations: ["p2:base", "battlefield:1"],
    });
    game.playerOne.expectFailure({ type: "chooseLocation", location: "battlefield:1" });
    game.playerTwo.expectFailure({ type: "chooseLocation", location: "battlefield:0" });
    expect([...suggestedActions(game.state, "p2")]).toContainEqual({
      type: "chooseLocation",
      location: "battlefield:1",
    });
    const saved = JSON.parse(JSON.stringify(game.state));
    expect(applyAction(saved, "p2", { type: "chooseLocation", location: "battlefield:1" }).ok).toBe(
      true,
    );
    expect(projectGame(saved, "p1").prompt).toMatchObject({ type: "token", player: "p2" });
    place(game, "battlefield:1");
    const token = game.id("p2", bird, "board");
    expect(game.state.cards[token]).toMatchObject({
      owner: "p2",
      controller: "p2",
      ready: false,
      location: "battlefield:1",
    });
    expect(keyword(game.state, game.state.cards[token], "deflect")).toBe(1);
    expect(keyword(game.state, game.state.cards[game.id("p1", roost, "board")], "deflect")).toBe(1);
  });
  it("requires payment to target it with an enemy spell", () =>
    expectDeflectPayment("unl-130-219"));
});
