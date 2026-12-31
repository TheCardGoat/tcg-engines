import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, projectGame, suggestedActions } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";

const abandon = "unl-131-219",
  verdict = "unl-204-219",
  unit = "ogn-219-298",
  discipline = "ogn-058-298",
  retreat = "ogn-104-298",
  windwall = "ogn-064-298",
  reversal = "ogn-080-298";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function fund(game: RiftboundTestEngine, cardId: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(cardId).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
}
function start(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  fund(game, cardId, player);
  game.asPlayer(player).play(game.id(player, cardId, "hand"), { targets });
}
function cast(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  start(game, cardId, targets, player);
  game.settle({ triggerOrder: "listed" });
}
function finishPredict(game: RiftboundTestEngine, recycle = false, player: PlayerId = "p2") {
  expect(game.state.prompt).toMatchObject({ type: "cards", reason: "predict", player });
  game.asPlayer(player).chooseCards(recycle ? [game.asPlayer(player).state.deck[0]] : []);
  game.settle({ triggerOrder: "listed" });
}

describe("Abandon", () => {
  for (const recycle of [false, true])
    it(`returns the countered card directly to hand and Predicts (${recycle ? "recycle" : "keep"})`, () => {
      const game = setup({ hand: [discipline], board: [{ cardId: unit }] }, { hand: [abandon] });
      const target = game.id("p1", unit, "board"),
        spell = game.id("p1", discipline, "hand");
      start(game, discipline, [[target]]);
      const paidEnergy = game.playerOne.state.energy;
      const deck = game.playerTwo.state.deck;
      cast(game, abandon, [[spell]], "p2");
      expect(game.card(spell).zone).toBe("hand");
      expect(game.playerOne.state.trash).not.toContain(spell);
      expect(game.playerOne.state.energy).toBe(paidEnergy);
      expect(game.playerOne.state.cardsDrawnThisTurn ?? 0).toBe(0);
      expect(game.card(target).modifiers).toEqual([]);
      expect(projectGame(game.state, "p1").choiceCards).toBeUndefined();
      expect(projectGame(game.state, "p2").choiceCards?.map((c) => c.id)).toEqual([deck[0]]);
      finishPredict(game, recycle);
      expect(game.playerTwo.state.deck).toEqual(recycle ? [...deck.slice(1), deck[0]] : deck);
      expect(game.state.chain).toEqual([]);
    });
  it("can counter its controller's own spell and does not refund either payment", () => {
    const game = setup({ hand: [discipline, abandon], board: [{ cardId: unit }] });
    start(game, discipline, [[game.id("p1", unit, "board")]]);
    cast(game, abandon, [[game.id("p1", discipline, "chain")]]);
    finishPredict(game, false, "p1");
    expect(game.id("p1", discipline, "hand")).toBeDefined();
    expect(game.playerOne.state.energy).toBe(0);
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
      expect(game.card(original).zone).toBe("trash");
      expect(game.playerOne.state.cardsDrawnThisTurn ?? 0).toBe(counterOriginal ? 0 : 1);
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
    game.settle({ triggerOrder: "listed" });
    finishPredict(game);
    expect(game.card(spell)).toMatchObject({ zone: "hand", owner: "p1", controller: "p1" });
    expect(game.playerTwo.state.hand).not.toContain(spell);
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
    game.settle({ triggerOrder: "listed" });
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
    game.settle({ triggerOrder: "listed" });
    game.playerOne.play(spell, { targets: [[source]] });
    cast(game, abandon, [[spell]], "p2");
    finishPredict(game);
    expect(game.card(spell).zone).toBe("deck");
    expect(game.playerOne.state.deck.at(-1)).toBe(spell);
    expect(game.playerOne.state.hand).not.toContain(spell);
    expect(game.playerOne.state.trash).not.toContain(spell);
  });
});

describe("Keeper's Verdict", () => {
  for (const option of [0, 1])
    it(`lets the owner place the unit on the ${option ? "bottom" : "top"}`, () => {
      const game = setup(
        { hand: [verdict] },
        { board: [{ cardId: unit, location: "battlefield:0", damage: 1, buff: 1 }] },
      );
      const target = game.id("p2", unit, "board"),
        deck = game.playerTwo.state.deck;
      cast(game, verdict, [[target]]);
      expect(game.state.prompt).toMatchObject({ type: "choice", player: "p2" });
      game.playerOne.expectFailure({ type: "chooseOption", option });
      game.playerTwo.expectFailure({ type: "chooseOption", option: 2 });
      expect([...suggestedActions(game.state, "p2")]).toEqual([
        { type: "chooseOption", option: 0 },
        { type: "chooseOption", option: 1 },
      ]);
      const action = { type: "chooseOption" as const, option };
      const continued = applyAction(JSON.parse(JSON.stringify(game.state)), "p2", action);
      expect(continued.ok).toBe(true);
      game.act("p2", action);
      game.settle({ triggerOrder: "listed" });
      expect(game.playerTwo.state.deck).toEqual(option ? [...deck, target] : [target, ...deck]);
      expect(game.card(target)).toMatchObject({ zone: "deck", damage: 0, buff: 0 });
      expect(
        game.state.events.filter(
          (e) => e.card === target && ["killed", "recycled", "discarded"].includes(e.type),
        ),
      ).toEqual([]);
      expect(projectGame(game.state, "p1").cards.some((c) => c.id === target)).toBe(false);
    });
  it("the owner chooses even when the spell's controller owns the enemy unit", () => {
    const game = setup(
      { hand: [verdict] },
      { board: [{ cardId: unit, owner: "p1", location: "battlefield:0" }] },
    );
    const target = game.id("p2", unit, "board"),
      deck = game.playerOne.state.deck;
    cast(game, verdict, [[target]]);
    expect(game.state.prompt).toMatchObject({ type: "choice", player: "p1" });
    game.playerOne.chooseOption(0);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.deck).toEqual([target, ...deck]);
    expect(game.card(target).controller).toBe("p1");
  });
  it("rejects friendly units and enemy units in base", () => {
    const game = setup(
      { hand: [verdict], board: [{ cardId: unit, location: "battlefield:1" }] },
      { board: [{ cardId: unit }] },
    );
    fund(game, verdict);
    const card = game.id("p1", verdict, "hand");
    for (const player of ["p1", "p2"] as const)
      game.playerOne.expectFailure({
        type: "play",
        card,
        targets: [[game.id(player, unit, "board")]],
      });
    expect(game.playerOne.hasSuggestedAction((a) => a.type === "play" && a.card === card)).toBe(
      false,
    );
  });
  for (const response of [retreat, "ogs-011-024"])
    it(`does not ask for a choice when ${response} invalidates the target`, () => {
      const game = setup(
        { hand: [verdict] },
        { hand: [response], board: [{ cardId: unit, location: "battlefield:0" }] },
      );
      const target = game.id("p2", unit, "board"),
        deck = game.playerTwo.state.deck;
      start(game, verdict, [[target]]);
      cast(game, response, [[target]], "p2");
      expect(game.state.prompt).toBeUndefined();
      expect(game.playerTwo.state.deck).toEqual(deck);
      expect(game.card(target).zone).toBe(response === retreat ? "hand" : "board");
    });
  it("can still place a target that moved to a different battlefield", () => {
    const tideturner = "ogn-199-298";
    const game = setup(
      { hand: [verdict] },
      {
        hand: [tideturner],
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: "ogn-044-298", location: "battlefield:1" },
        ],
      },
    );
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.power(runes.chaos, 1);
    game.playerTwo.hide(game.id("p2", tideturner, "hand"), "battlefield:1");
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed" });
    const target = game.id("p2", unit, "board");
    start(game, verdict, [[target]]);
    game.pass();
    game.playerTwo.play(game.id("p2", tideturner, "hidden"));
    game.playerTwo.chooseTargets([[target]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).location).toBe("battlefield:1");
    expect(game.state.prompt).toMatchObject({ type: "choice", player: "p2" });
    game.playerTwo.chooseOption(1);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerTwo.state.deck.at(-1)).toBe(target);
  });
  it("removes a token instead of leaving it in the owner's deck", () => {
    const game = setup(
      { hand: [verdict] },
      { board: [{ cardId: "ogn-271-298", location: "battlefield:0" }] },
    );
    const target = game.id("p2", "ogn-271-298", "board"),
      deck = game.playerTwo.state.deck;
    cast(game, verdict, [[target]]);
    game.playerTwo.chooseOption(0);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).zone).toBe("removed");
    expect(game.playerTwo.state.deck).toEqual(deck);
  });
  it("Repeat gives each target's owner a separate choice with remapped targets", () => {
    const game = setup(
      { hand: [verdict], board: [{ cardId: "sfd-078-221" }] },
      {
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: "ogn-044-298", owner: "p1", location: "battlefield:0" },
        ],
      },
    );
    const first = game.id("p2", unit, "board"),
      second = game.id("p2", "ogn-044-298", "board");
    game.playerOne.power(runes.body, 1);
    game.playerOne.activate(game.id("p1", "sfd-078-221", "board"), 0);
    game.settle({ triggerOrder: "listed" });
    fund(game, verdict);
    fund(game, verdict);
    game.playerOne.play(game.id("p1", verdict, "hand"), {
      targets: [[first], [second]],
      repeat: [0],
    });
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({ type: "choice", player: "p2" });
    game.playerTwo.chooseOption(0);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({ type: "choice", player: "p1" });
    game.playerOne.chooseOption(1);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerTwo.state.deck[0]).toBe(first);
    expect(game.playerOne.state.deck.at(-1)).toBe(second);
  });
});
