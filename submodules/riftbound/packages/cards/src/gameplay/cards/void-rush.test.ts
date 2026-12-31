import { testRunes, runeBoard } from "../../../../engine/src/index.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  projectGame,
  suggestedActions,
} from "../../../../engine/src/index.ts";
const rush = "sfd-188-221",
  drag = "sfd-164-221",
  unit = "ogn-219-298",
  big = "ogn-088-298";
const runes = testRunes;
const resources = () => runeBoard(8);
function setup(deck: string[], hand = [rush]) {
  return new RiftboundTestEngine(
    {
      p1: { hand, deck, board: resources() },
      p2: {
        hand: ["ogn-064-298"],
        board: [...resources(), { cardId: big, location: "battlefield:0" }],
      },
    },
    ["ogn-278-298", "ogn-280-298"],
  );
}

function cast(game: RiftboundTestEngine, id: string, targets: string[][] = []) {
  const cost = getGameplayCard(id).cost;
  game.playerOne.energy(cost.energy);
  if (cost.power) game.playerOne.power(runes[cost.domains[0]], cost.power);
  game.playerOne.play(game.id("p1", id, "hand"), { targets });
  game.settle({ triggerOrder: "listed" });
}
describe("Void Rush and Drag Under", () => {
  it("reveals two, draws the unchosen card before the selected unit finalizes, and discounts only Energy", () => {
    const game = setup([unit, big, unit]);
    const [selected, drawn, untouched] = game.playerOne.state.deck;
    cast(game, rush);
    expect(game.state.prompt?.type).toBe("inspectDeck");
    expect(
      projectGame(game.state, "p2")
        .events.filter((e) => e.type === "revealed")
        .map((e) => ({ id: e.card, cardId: e.cardId })),
    ).toEqual([
      { id: selected, cardId: unit },
      { id: drawn, cardId: big },
    ]);
    game.playerOne.chooseCards([selected]);
    expect(game.state.prompt?.type).toBe("finalizePlay");
    expect(game.playerOne.state.hand).toEqual([drawn]);
    expect(game.playerOne.state.deck).toEqual([untouched]);
    expect(game.card(game.id("p1", rush)).zone).toBe("trash");
    expect(game.state.pendingPlays?.[0].original.zone).toBe("banished");
    game.playerOne.expectFailure({ type: "play", card: selected });
    game.playerOne.energy(getGameplayCard(unit).cost.energy - 2);
    game.playerOne.play(selected);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(selected)).toMatchObject({ zone: "board", ready: false });
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.state.events.filter((e) => e.type === "draw")).toHaveLength(1);
  });
  it("stacks Drag Under's non-hand discount with Void Rush but still requires Order Power", () => {
    const game = setup([drag, unit]);
    const [selected, drawn] = game.playerOne.state.deck;
    cast(game, rush);
    game.playerOne.chooseCards([selected]);
    const play = { type: "play" as const, card: selected, targets: [[game.id("p2", big)]] };
    game.playerOne.expectFailure(play);
    game.playerOne.energy(1);
    game.playerOne.expectFailure(play);
    game.playerOne.power(runes.order);
    expect(suggestedActions(game.state, "p1")).toContainEqual(expect.objectContaining(play));
    game.act("p1", play);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p2", big)).zone).toBe("trash");
    expect(game.card(selected).zone).toBe("trash");
    expect(game.playerOne.state.hand).toEqual([drawn]);
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.playerOne.state.power.order).toBe(0);
  });
  it("charges Drag Under its full five Energy from hand and rejects a base unit", () => {
    const game = setup([unit], [drag]);
    game.playerOne.energy(3);
    game.playerOne.power(runes.order);
    const spell = game.id("p1", drag),
      target = game.id("p2", big);
    game.playerOne.expectFailure({ type: "play", card: spell, targets: [[target]] });
    game.playerOne.energy(2);
    game.playerOne.play(spell, { targets: [[target]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.card(target).zone).toBe("trash");
    const baseGame = new RiftboundTestEngine({
      p1: { hand: [drag], board: [...resources(), { cardId: unit }] },
    });
    baseGame.playerOne.energy(5);
    baseGame.playerOne.power(runes.order);
    baseGame.playerOne.expectFailure({
      type: "play",
      card: baseGame.id("p1", drag),
      targets: [[baseGame.id("p1", unit)]],
    });
  });
  it("draws both revealed cards when the player declines to banish one", () => {
    const game = setup([unit, big]);
    const cards = game.playerOne.state.deck;
    cast(game, rush);
    game.playerOne.chooseCards([]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.hand).toEqual(cards);
    expect(game.state.pendingPlays ?? []).toEqual([]);
    expect(game.state.events.filter((e) => e.type === "draw")).toHaveLength(2);
  });
  it.each([{ deck: [] }, { deck: [unit] }])(
    "does not burn out with a short deck $deck",
    ({ deck }) => {
      const game = setup(deck);
      const cards = game.playerOne.state.deck;
      cast(game, rush);
      if (game.state.prompt?.type === "inspectDeck") game.playerOne.chooseCards([]);
      game.settle({ triggerOrder: "listed" });
      expect(game.playerOne.state.hand).toEqual(cards);
      expect(game.state.events.some((e) => e.type === "burnout")).toBe(false);
    },
  );
  it("a selected card that cannot be played stays banished and is not drawn", () => {
    const game = setup([drag, unit]);
    const [selected, drawn] = game.playerOne.state.deck;
    cast(game, rush);
    game.playerOne.chooseCards([selected]);
    game.playerOne.cancelPlay();
    expect(game.card(selected).zone).toBe("banished");
    expect(game.playerOne.state.hand).toEqual([drawn]);
  });
  it("countering Void Rush prevents both the inspection and the draw", () => {
    const game = setup([drag, unit]);
    const deck = game.playerOne.state.deck;
    game.playerOne.energy(2);
    game.playerOne.power(runes.fury);
    game.playerOne.play(game.id("p1", rush));
    game.pass();
    const cost = getGameplayCard("ogn-064-298").cost;
    game.playerTwo.energy(cost.energy);
    game.playerTwo.power(runes.calm, cost.power);
    game.playerTwo.play(game.id("p2", "ogn-064-298"), { targets: [[game.id("p1", rush)]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.deck).toEqual(deck);
    expect(game.playerOne.state.hand).toEqual([]);
    expect(game.state.events.some((e) => e.type === "revealed" || e.type === "draw")).toBe(false);
  });
  it("Repeat keeps each inspection's selected cards and remainder independent", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [rush],
          deck: [unit, big, unit, big],
          board: [...resources(), { cardId: "sfd-078-221" }],
        },
      },
      ["ogn-278-298", "ogn-280-298"],
    );
    const [first, firstDraw, second, secondDraw] = game.playerOne.state.deck;
    game.playerOne.power(runes.mind);
    game.playerOne.activate(game.id("p1", "sfd-078-221"), 0);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.energy(4);
    game.playerOne.power(runes.fury, 2);
    game.playerOne.play(game.id("p1", rush), { repeat: [0] });
    game.settle({ triggerOrder: "listed" });
    game.playerOne.chooseCards([first]);
    expect(game.state.prompt?.type).toBe("inspectDeck");
    expect(game.playerOne.state.hand).toEqual([firstDraw]);
    game.playerOne.chooseCards([second]);
    expect(game.playerOne.state.hand).toEqual([firstDraw, secondDraw]);
    expect(game.state.pendingPlays?.map((play) => play.card)).toEqual([first, second]);
    game.playerOne.energy(2 * (getGameplayCard(unit).cost.energy - 2));
    game.playerOne.play(first);
    game.playerOne.play(second);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(first).zone).toBe("board");
    expect(game.card(second).zone).toBe("board");
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("serializes the revealed-card selection and pending-play continuation", () => {
    const game = setup([drag, unit]);
    const selected = game.playerOne.state.deck[0];
    cast(game, rush);
    const action = { type: "chooseCards", cards: [selected] } as const;
    const command = { ...action, cards: [...action.cards] };
    const result = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", command);
    expect(result.ok).toBe(true);
    game.act("p1", command);
    if (result.ok)
      expect(JSON.parse(JSON.stringify(result.state))).toEqual(
        JSON.parse(JSON.stringify(game.state)),
      );
  });
});
