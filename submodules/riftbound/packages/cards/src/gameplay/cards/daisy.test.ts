import { describe, expect, it } from "vitest";

import {
  daisy,
  unit,
  bird,
  cat,
  dog,
  poro,
  retreat,
  runes,
  setup,
  settle,
  castDaisy,
} from "../testing/daisy-curtain-call.ts";

describe("Daisy!", () => {
  it.each([0, 1, 2, 3, 4])("discounts once per represented tag (%i)", (count) => {
    const game = setup({
      hand: [daisy],
      board: [bird, cat, dog, poro].slice(0, count).map((cardId) => ({ cardId })),
    });
    const id = castDaisy(game, 9 - count);
    expect(game.state.cards[id]).toMatchObject({ zone: "board", ready: true });
    expect(game.state.players.p1.energy).toBe(0);
  });
  it("does not count duplicate tags or opposing units", () => {
    const game = setup(
      { hand: [daisy], board: [{ cardId: bird }, { cardId: bird }] },
      { board: [{ cardId: cat }, { cardId: dog }, { cardId: poro }] },
    );
    castDaisy(game, 8);
    expect(game.state.players.p1.energy).toBe(0);
  });
  it("counts Ivern's gained tag", () => {
    const game = setup({
      hand: [daisy, "unl-177-219"],
      board: [{ cardId: cat }, { cardId: dog }, { cardId: poro }],
    });
    game.energy("p1", 6);
    game.playerOne.play(game.id("p1", "unl-177-219", "hand"), { chosenTag: "Bird" });
    castDaisy(game, 5);
    expect(game.state.players.p1.energy).toBe(0);
  });
  it("still requires both Power and sufficient discounted Energy", () => {
    const game = setup({
        hand: [daisy],
        board: [bird, cat, dog, poro].map((cardId) => ({ cardId })),
      }),
      id = game.id("p1", daisy, "hand");
    game.energy("p1", 4);
    game.power("p1", runes.calm, 2);
    game.playerOne.expectFailure({ type: "play", card: id });
    game.energy("p1", 1);
    game.playerOne.play(id);
    expect(game.state.players.p1.power.calm).toBe(0);
  });
  it("stuns an enemy here when attacking with all four tags", () => {
    const game = setup(
        { hand: [daisy], board: [bird, cat, dog, poro].map((cardId) => ({ cardId })) },
        {
          board: [
            { cardId: unit, location: "battlefield:0" },
            { cardId: unit, location: "battlefield:1" },
          ],
        },
      ),
      id = castDaisy(game, 5);
    const enemies = Object.values(game.state.cards).filter(
      (c) => c.controller === "p2" && c.cardId === unit,
    );
    game.playerOne.move([id], "battlefield:0");
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [[enemies[1].id]] });
    game.playerOne.chooseTargets([[enemies[0].id]]);
    settle(game);
    expect(game.state.cards[enemies[0].id].stunned).toBe(true);
    expect(game.state.cards[enemies[1].id].stunned).toBe(false);
  });
  it("does not trigger while missing a tag", () => {
    const game = setup(
        { hand: [daisy], board: [bird, cat, dog].map((cardId) => ({ cardId })) },
        { board: [{ cardId: unit, location: "battlefield:0" }] },
      ),
      id = castDaisy(game, 6);
    game.playerOne.move([id], "battlefield:0");
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
  });
  it("does not recheck its attack condition after the trigger is finalized", () => {
    const game = setup(
        { hand: [daisy, retreat], board: [bird, cat, dog, poro].map((cardId) => ({ cardId })) },
        { board: [{ cardId: unit, location: "battlefield:0" }] },
      ),
      id = castDaisy(game, 5),
      target = game.id("p2", unit, "board");
    game.playerOne.move([id], "battlefield:0");
    game.playerOne.chooseTargets([[target]]);
    if (game.state.priority !== "p1") game.pass();
    game.energy("p1", 1);
    game.playerOne.play(game.id("p1", retreat, "hand"), {
      targets: [[game.id("p1", poro, "board")]],
    });
    settle(game);
    expect(game.state.cards[target].stunned).toBe(true);
  });
});
