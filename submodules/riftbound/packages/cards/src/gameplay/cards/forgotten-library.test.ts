import { describe, expect, it } from "vitest";

import {
  library,
  consult,
  dramatics,
  apprentice,
  unit,
  windWall,
  setup,
  settle,
  fund,
  cast,
} from "../testing/spell-energy-history.ts";

describe("Forgotten Library", () => {
  for (const owner of [undefined, "p1", "p2"] as const)
    it(`only the controller's qualifying spell triggers Predict (controller=${owner})`, () => {
      const game = setup(
        {
          hand: [consult],
          board: owner === "p1" ? [{ cardId: unit, location: "battlefield:0" }] : [],
        },
        { board: owner === "p2" ? [{ cardId: unit, location: "battlefield:0" }] : [] },
        library,
      );
      fund(game, consult);
      cast(game);
      settle(game);
      if (owner === "p1") {
        expect(game.state.prompt).toMatchObject({ type: "cards", reason: "predict", player: "p1" });
        game.playerOne.chooseCards([]);
        settle(game);
      } else expect(game.state.prompt).toBeUndefined();
    });
  it("Repeat qualifies as one spell and produces one Predict", () => {
    const game = setup(
      { hand: [dramatics], board: [{ cardId: unit, location: "battlefield:0" }] },
      {},
      library,
    );
    fund(game, dramatics, "p1", 4);
    cast(game, dramatics, { repeat: [0] });
    settle(game);
    expect(game.state.prompt).toMatchObject({ type: "cards", reason: "predict" });
    game.playerOne.chooseCards([]);
    settle(game);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
  });
  it("does not trigger for a discounted spell or a unit", () => {
    const game = setup(
      { hand: [consult, unit], board: [{ cardId: apprentice, location: "battlefield:0" }] },
      {},
      library,
    );
    fund(game, consult, "p1", 3);
    cast(game);
    settle(game);
    expect(game.state.prompt).toBeUndefined();
    fund(game, unit);
    cast(game, unit);
    settle(game);
    expect(game.state.prompt).toBeUndefined();
  });
  it("does not trigger if the spell is countered", () => {
    const game = setup(
      { hand: [consult], board: [{ cardId: unit, location: "battlefield:0" }] },
      { hand: [windWall] },
      library,
    );
    fund(game, consult);
    cast(game);
    fund(game, windWall, "p2");
    cast(game, windWall, { targets: [[game.id("p1", consult, "chain")]] }, "p2");
    settle(game);
    expect(game.state.prompt).toBeUndefined();
  });
});
