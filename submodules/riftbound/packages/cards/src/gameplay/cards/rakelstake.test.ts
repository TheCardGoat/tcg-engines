import { describe, expect, it } from "vitest";

import { applyAction, projectGame } from "../../../../engine/src/index.ts";

import {
  rakelstake,
  unit,
  standard,
  encore,
  setup,
  settle,
  end,
  fund,
  play,
  predict,
} from "../testing/radiance-circle-amphitheater-rakelstake-monastery.ts";

describe("Rakelstake", () => {
  it("privately Predicts once for the first gear or unit, even when its controller does not control the battlefield", () => {
    const g = setup(
      { hand: [standard, standard] },
      { hand: [standard], board: [{ cardId: unit, location: "battlefield:0" }] },
      [rakelstake, "ogn-278-298"],
    );
    const top = g.state.players.p1.deck[0];
    play(g, standard, "battlefield:0");
    expect(g.state.prompt).toMatchObject({
      type: "cards",
      reason: "predict",
      player: "p1",
      options: [top],
    });
    expect(projectGame(g.state, "p1").choiceCards).toHaveLength(1);
    expect(projectGame(g.state, "p2").choiceCards).toBeUndefined();
    const action = { type: "chooseCards" as const, cards: [top] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    settle(g);
    expect(g.state.players.p1.deck.at(-1)).toBe(top);
    play(g, standard, "battlefield:0");
    expect(g.state.prompt).toBeUndefined();
    end(g);
    play(g, standard, "battlefield:0", 0, "p2");
    expect(g.state.prompt).toMatchObject({ type: "cards", reason: "predict", player: "p2" });
    predict(g);
  });
  it("does not count base or distant plays, but shares unit and gear plays at the actual field", () => {
    const g = setup(
      { hand: [unit, unit, standard], board: [{ cardId: unit, location: "battlefield:0" }] },
      {},
      [rakelstake, "ogn-278-298"],
    );
    play(g, unit);
    expect(g.state.prompt).toBeUndefined();
    play(g, standard, "battlefield:1");
    expect(g.state.prompt).toBeUndefined();
    play(g, unit, "battlefield:0");
    expect(g.state.prompt?.type).toBe("cards");
    predict(g);
    expect(g.state.prompt).toBeUndefined();
  });
  it("Predicts only once when two zero-cost tokens are played here by the same spell", () => {
    const g = setup({ hand: [encore], board: [{ cardId: unit, location: "battlefield:0" }] }, {}, [
      rakelstake,
      "ogn-278-298",
    ]);
    fund(g, encore);
    g.playerOne.play(g.id("p1", encore, "hand"), { modes: [1, 2], targets: [[]] });
    settle(g);
    for (let i = 0; i < 2; i++) {
      g.playerOne.chooseLocation("battlefield:0");
      settle(g);
    }
    predict(g);
    expect(g.state.prompt).toBeUndefined();
    expect(g.state.chain).toHaveLength(0);
  });
  it("keeps each physical battlefield's first-play limit independent", () => {
    const g = setup({ hand: [standard, standard] }, {}, [rakelstake, rakelstake]);
    for (const location of ["battlefield:0", "battlefield:1"] as const) {
      play(g, standard, location);
      predict(g);
    }
    expect(g.state.players.p1.unitOrGearPlayLocations).toEqual(["battlefield:0", "battlefield:1"]);
  });
});
