import { describe, expect, it } from "vitest";

import { projectGame } from "../../../../engine/src/index.ts";

import {
  abandon,
  unit,
  discipline,
  windwall,
  reversal,
  setup,
  settle,
  start,
  cast,
  finishPredict,
} from "../testing/unleashed-counter-deck.ts";

describe("Abandon", () => {
  for (const recycle of [false, true])
    it(`returns the countered card directly to hand and Predicts (${recycle ? "recycle" : "keep"})`, () => {
      const game = setup({ hand: [discipline], board: [{ cardId: unit }] }, { hand: [abandon] });
      const target = game.id("p1", unit, "board"),
        spell = game.id("p1", discipline, "hand");
      start(game, discipline, [[target]]);
      const paidEnergy = game.state.players.p1.energy;
      const deck = game.state.players.p2.deck;
      cast(game, abandon, [[spell]], "p2");
      expect(game.state.cards[spell].zone).toBe("hand");
      expect(game.state.players.p1.trash).not.toContain(spell);
      expect(game.state.players.p1.energy).toBe(paidEnergy);
      expect(game.state.players.p1.cardsDrawnThisTurn ?? 0).toBe(0);
      expect(game.state.cards[target].modifiers).toEqual([]);
      expect(projectGame(game.state, "p1").choiceCards).toBeUndefined();
      expect(projectGame(game.state, "p2").choiceCards?.map((c) => c.id)).toEqual([deck[0]]);
      finishPredict(game, recycle);
      expect(game.state.players.p2.deck).toEqual(recycle ? [...deck.slice(1), deck[0]] : deck);
      expect(game.state.chain).toEqual([]);
    });
  it("can counter its controller's own spell and does not refund either payment", () => {
    const game = setup({ hand: [discipline, abandon], board: [{ cardId: unit }] });
    start(game, discipline, [[game.id("p1", unit, "board")]]);
    cast(game, abandon, [[game.id("p1", discipline, "chain")]]);
    finishPredict(game, false, "p1");
    expect(game.id("p1", discipline, "hand")).toBeDefined();
    expect(game.state.players.p1.energy).toBe(0);
  });
  for (const counterOriginal of [false, true])
    it(`handles ${counterOriginal ? "a missing target and still Predicts" : "being countered without Predicting"}`, () => {
      const game = setup(
        { hand: [discipline, windwall], board: [{ cardId: unit }] },
        { hand: [abandon] },
      );
      start(game, discipline, [[game.id("p1", unit, "board")]]);
      const original = game.id("p1", discipline, "chain");
      start(game, abandon, [[original]], "p2");
      cast(game, windwall, [[counterOriginal ? original : game.id("p2", abandon, "chain")]]);
      if (counterOriginal) finishPredict(game);
      else expect(game.state.prompt).toBeUndefined();
      expect(game.state.cards[original].zone).toBe("trash");
      expect(game.state.players.p1.cardsDrawnThisTurn ?? 0).toBe(counterOriginal ? 0 : 1);
    });
  it("returns a stolen spell to its owner, not its current controller", () => {
    const game = setup(
      { hand: [discipline], board: [{ cardId: unit }] },
      { hand: [abandon, reversal] },
    );
    start(game, discipline, [[game.id("p1", unit, "board")]]);
    const spell = game.id("p1", discipline, "chain");
    start(game, abandon, [[spell]], "p2");
    cast(game, reversal, [[spell]], "p2");
    game.playerTwo.keepChoices();
    settle(game);
    finishPredict(game);
    expect(game.state.cards[spell]).toMatchObject({ zone: "hand", owner: "p1", controller: "p1" });
    expect(game.state.players.p2.hand).not.toContain(spell);
  });
  it("a stolen Abandon Predicts for its new controller", () => {
    const game = setup(
      { hand: [discipline, reversal], board: [{ cardId: unit }] },
      { hand: [abandon] },
    );
    start(game, discipline, [[game.id("p1", unit, "board")]]);
    start(game, abandon, [[game.id("p1", discipline, "chain")]], "p2");
    cast(game, reversal, [[game.id("p2", abandon, "chain")]]);
    game.playerOne.keepChoices();
    settle(game);
    finishPredict(game, true, "p1");
    expect(game.id("p1", discipline, "hand")).toBeDefined();
  });
  it("an empty Predict deck does not prevent the counter or cause burnout", () => {
    const game = setup(
      { hand: [discipline], board: [{ cardId: unit }] },
      { hand: [abandon], deck: [] },
    );
    start(game, discipline, [[game.id("p1", unit, "board")]]);
    cast(game, abandon, [[game.id("p1", discipline, "chain")]], "p2");
    expect(game.state.prompt).toBeUndefined();
    expect(game.id("p1", discipline, "hand")).toBeDefined();
    expect(game.state.events.filter((e) => e.type === "burnout")).toEqual([]);
  });
  it("preserves Kai'Sa's delayed recycle when the countered spell leaves the chain", () => {
    const game = setup(
      { points: 3, trash: [discipline], board: [{ cardId: "ogn-112-298" }] },
      { hand: [abandon] },
    );
    const source = game.id("p1", "ogn-112-298", "board"),
      spell = game.id("p1", discipline, "trash");
    game.playerOne.move([source], "battlefield:0");
    game.pass();
    game.pass();
    game.playerOne.chooseTargets([[spell]]);
    settle(game);
    game.playerOne.play(spell, { targets: [[source]] });
    cast(game, abandon, [[spell]], "p2");
    finishPredict(game);
    expect(game.state.cards[spell].zone).toBe("deck");
    expect(game.state.players.p1.deck.at(-1)).toBe(spell);
    expect(game.state.players.p1.hand).not.toContain(spell);
    expect(game.state.players.p1.trash).not.toContain(spell);
  });
});
