import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, projectGame } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const unit = "ogn-219-298",
  retreat = "ogn-104-298",
  flash = "ogs-011-024";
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
    Object.values(runes).flatMap((cardId) => Array.from({ length: 16 }, () => ({ cardId })));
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
function end(game: RiftboundTestEngine) {
  game.asPlayer(game.state.turnPlayer).endTurn();
  game.settle({ triggerOrder: "listed" });
}

const hwei = "unl-080-219",
  ivern = "unl-051-219",
  herald = "unl-179-219",
  gear = "ogn-032-298";
function choose(game: RiftboundTestEngine, targets: string[][]) {
  expect(game.state.prompt?.type).toBe("targets");
  game.asPlayer(game.state.prompt!.player).chooseTargets(targets);
  game.settle({ triggerOrder: "listed" });
}
function pick(game: RiftboundTestEngine, cards: string[]) {
  const player = game.state.prompt?.player;
  if (!player) throw new Error("Missing card choice");
  game.asPlayer(player).chooseCards(cards);
  game.settle({ triggerOrder: "listed" });
}
function move(
  game: RiftboundTestEngine,
  card: string,
  destination: "p1:base" | "battlefield:0" = "battlefield:0",
) {
  game.playerOne.move([card], destination);
  game.settle({ triggerOrder: "listed" });
}

describe("Hwei's discard branches", () => {
  for (const discarded of [unit, flash])
    it(`permits a response between discarding ${discarded} and resolving its reflexive effect`, () => {
      const game = setup({
        hand: [retreat, discarded],
        board: [{ cardId: hwei }, { cardId: unit, location: "battlefield:0" }],
      });
      const card = game.id("p1", hwei, "board");
      move(game, card);
      game.playerOne.chooseCards([game.id("p1", discarded, "hand")]);
      expect(game.state.chain).toHaveLength(1);
      expect(game.state.prompt).toBeUndefined();
      cast(game, retreat, [[card]]);
      expect(game.card(card).zone).toBe("hand");
      expect(game.might(card)).toBe(5);
      expect(game.playerOne.state.cardsDrawnThisTurn).toBe(discarded === unit ? 1 : 2);
    });
  it("can discard the card just drawn and chooses runes only afterward", () => {
    const game = setup({
      deck: [gear, unit],
      board: [{ cardId: hwei }, { cardId: unit, location: "battlefield:0" }],
    });
    const top = game.playerOne.state.deck[0];
    move(game, game.id("p1", hwei, "board"));
    expect(game.state.prompt).toMatchObject({ type: "cards", reason: "discard", options: [top] });
    pick(game, [top]);
    expect(game.state.prompt?.type).toBe("targets");
    choose(game, [[]]);
    expect(game.card(top).zone).toBe("trash");
  });
  it("has no branch if it cannot draw or discard a card", () => {
    const game = setup({
      deck: [],
      board: [{ cardId: hwei }, { cardId: unit, location: "battlefield:0" }],
    });
    const card = game.id("p1", hwei, "board");
    move(game, card);
    expect(game.state.prompt).toBeUndefined();
    expect(game.playerOne.state.cardsDrawnThisTurn ?? 0).toBe(0);
    expect(game.might(card)).toBe(5);
    expect(game.state.events.filter((e) => e.type === "discarded")).toHaveLength(0);
  });
  for (const discarded of [unit, gear, retreat])
    it(`applies only the branch for ${discarded}`, () => {
      const game = setup({
        hand: [discarded],
        board: [
          { cardId: hwei },
          { cardId: unit, location: "battlefield:0" },
          { cardId: runes.mind, ready: false },
        ],
      });
      const card = game.id("p1", hwei, "board"),
        discard = game.id("p1", discarded, "hand");
      const rune = game.ids("p1", runes.mind, "board").find((id) => !game.card(id).ready)!;
      move(game, card);
      expect(game.state.prompt).toMatchObject({ type: "cards", reason: "discard" });
      expect(game.playerOne.state.cardsDrawnThisTurn).toBe(1);
      const action = { type: "chooseCards" as const, cards: [discard] };
      expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action).ok).toBe(true);
      pick(game, [discard]);
      if (discarded === gear) choose(game, [[rune]]);
      expect(game.card(discard).zone).toBe("trash");
      expect(game.playerOne.state.cardsDrawnThisTurn).toBe(discarded === retreat ? 2 : 1);
      expect(game.card(rune).ready).toBe(discarded === gear);
      expect(game.might(card)).toBe(discarded === unit ? 8 : 5);
      end(game);
      expect(game.might(card)).toBe(5);
    });
  it("can choose zero runes after drawing and discarding a gear", () => {
    const game = setup({
      hand: [gear],
      board: [{ cardId: hwei }, { cardId: unit, location: "battlefield:0" }],
    });
    move(game, game.id("p1", hwei, "board"));
    pick(game, [game.id("p1", gear, "hand")]);
    choose(game, [[]]);
    expect(game.playerOne.state.cardsDrawnThisTurn).toBe(1);
  });
  it("allows up to two enemy runes and does not allow units as rune targets", () => {
    const game = setup(
      { hand: [gear], board: [{ cardId: hwei }, { cardId: unit, location: "battlefield:0" }] },
      {
        board: [
          { cardId: runes.mind, ready: false },
          { cardId: runes.calm, ready: false },
        ],
      },
    );
    move(game, game.id("p1", hwei, "board"));
    pick(game, [game.id("p1", gear, "hand")]);
    const runesToReady = [runes.mind, runes.calm].map(
      (r) => game.ids("p2", r, "board").find((id) => !game.card(id).ready)!,
    );
    game.playerOne.expectFailure({
      type: "chooseTargets",
      targets: [[game.id("p1", unit, "board")]],
    });
    game.playerOne.expectFailure({
      type: "chooseTargets",
      targets: [[...runesToReady, game.id("p2", runes.body, "board")]],
    });
    choose(game, [runesToReady]);
    for (const id of runesToReady) expect(game.card(id).ready).toBe(true);
  });
  it("still draws and discards after Hwei leaves, but cannot modify his new incarnation", () => {
    const game = setup({
      hand: [retreat, unit],
      board: [{ cardId: hwei }, { cardId: unit, location: "battlefield:0" }],
    });
    const card = game.id("p1", hwei, "board");
    game.playerOne.move([card], "battlefield:0");
    cast(game, retreat, [[card]]);
    pick(game, [game.id("p1", unit, "hand")]);
    expect(game.card(card).zone).toBe("hand");
    expect(game.might(card)).toBe(5);
    expect(game.playerOne.state.cardsDrawnThisTurn).toBe(1);
  });
});

describe("Ivern's inspection and reflexive buff", () => {
  it("handles an empty deck without a draw or reflexive buff", () => {
    const game = setup({ hand: [ivern], deck: [] });
    cast(game, ivern);
    expect(game.state.prompt).toBeUndefined();
    expect(game.playerOne.state.cardsDrawnThisTurn ?? 0).toBe(0);
    expect(game.playerTwo.state.points).toBe(0);
  });
  for (const pet of ["ogn-013-298", "ogn-135-298", "ogn-165-298", "ogn-216-298"])
    it(`draws the selected pet ${pet}, recycles the rest, then chooses a friendly buff target`, () => {
      const game = setup({ hand: [ivern], deck: [pet, gear, retreat, unit] });
      const original = game.playerOne.state.deck;
      cast(game, ivern);
      expect(game.state.prompt).toMatchObject({ type: "inspectDeck", cards: original.slice(0, 3) });
      expect(projectGame(game.state, "p2").choiceCards).toBeUndefined();
      pick(game, [original[0]]);
      expect(game.card(original[0]).zone).toBe("hand");
      expect(game.playerOne.state.deck[0]).toBe(original[3]);
      expect(new Set(game.playerOne.state.deck.slice(1))).toEqual(new Set(original.slice(1, 3)));
      expect(game.playerOne.state.cardsDrawnThisTurn).toBe(1);
      expect(game.state.events.filter((e) => e.type === "revealed").map((e) => e.card)).toEqual([
        original[0],
      ]);
      choose(game, [[game.id("p1", ivern, "board")]]);
      expect(game.card(game.id("p1", ivern, "board")).buff).toBe(1);
    });
  for (const selected of [true, false])
    it(`does not buff for ${selected ? "a non-pet unit" : "a declined pet"}`, () => {
      const game = setup({
        hand: [ivern],
        deck: [selected ? unit : "ogn-013-298", gear, retreat, unit],
      });
      const top = game.playerOne.state.deck[0];
      cast(game, ivern);
      pick(game, selected ? [top] : []);
      expect(game.state.prompt).toBeUndefined();
      expect(game.card(game.id("p1", ivern, "board")).buff).toBe(0);
      expect(game.playerOne.state.cardsDrawnThisTurn ?? 0).toBe(selected ? 1 : 0);
    });
  it("triggers on hold and permits reactions to the later buff", () => {
    const game = setup({
      hand: [retreat],
      deck: ["ogn-013-298", gear, retreat, unit, unit],
      board: [{ cardId: ivern, location: "battlefield:0" }],
    });
    end(game);
    end(game);
    expect(game.state.prompt?.type).toBe("inspectDeck");
    const top = game.playerOne.state.deck[0];
    pick(game, [top]);
    const card = game.id("p1", ivern, "board");
    game.playerOne.chooseTargets([[card]]);
    cast(game, retreat, [[card]]);
    expect(game.card(card)).toMatchObject({ zone: "hand", buff: 0 });
  });
  it("continues the inspection after its source returns to hand and skips a buff with no legal target", () => {
    const game = setup({ hand: [ivern, retreat], deck: ["ogn-013-298", gear, unit] });
    start(game, ivern);
    const card = game.id("p1", ivern, "board");
    cast(game, retreat, [[card]]);
    pick(game, [game.playerOne.state.deck[0]]);
    expect(game.card(card).zone).toBe("hand");
    expect(game.playerOne.state.cardsDrawnThisTurn).toBe(1);
    expect(game.state.prompt).toBeUndefined();
  });
});

describe("Rift Herald's inspection and death play", () => {
  it("does nothing after death with no unit in hand", () => {
    const game = setup({ hand: ["ogn-229-298", gear], board: [{ cardId: herald }] });
    cast(game, "ogn-229-298", [[game.id("p1", herald, "board")]]);
    expect(game.state.prompt).toBeUndefined();
    expect(game.playerOne.state.hand).toEqual([game.id("p1", gear, "hand")]);
  });
  it("permits declining the movement inspection's unit draw", () => {
    const game = setup({
      deck: [unit, gear, retreat],
      board: [{ cardId: herald }, { cardId: unit, location: "battlefield:0" }],
    });
    const original = game.playerOne.state.deck;
    move(game, game.id("p1", herald, "board"));
    pick(game, []);
    expect(new Set(game.playerOne.state.deck)).toEqual(new Set(original));
    expect(game.playerOne.state.cardsDrawnThisTurn ?? 0).toBe(0);
  });
  it("inspects on movement to a battlefield, but not on movement back to base", () => {
    const game = setup({
      deck: [unit, gear, retreat, unit],
      board: [{ cardId: herald }, { cardId: unit, location: "battlefield:0" }],
      hand: ["ogn-146-298"],
    });
    const card = game.id("p1", herald, "board"),
      top = game.playerOne.state.deck[0];
    move(game, card);
    pick(game, [top]);
    expect(game.card(top).zone).toBe("hand");
    cast(game, "ogn-146-298", [[card]]);
    move(game, card, "p1:base");
    expect(game.state.prompt).toBeUndefined();
    expect(game.playerOne.state.cardsDrawnThisTurn).toBe(1);
  });
  for (const decline of [false, true])
    it(`${decline ? "may decline" : "plays"} a private unit after death`, () => {
      const game = setup({
        hand: ["ogn-229-298", unit],
        board: [{ cardId: herald }, { cardId: unit, location: "battlefield:0" }],
      });
      cast(game, "ogn-229-298", [[game.id("p1", herald, "board")]]);
      const card = game.id("p1", unit, "hand");
      expect(game.state.prompt?.type).toBe("selectCards");
      expect(projectGame(game.state, "p2").choiceCards).toBeUndefined();
      pick(game, decline ? [] : [card]);
      if (!decline) {
        expect(game.state.prompt?.type).toBe("finalizePlay");
        game.playerOne.expectFailure({ type: "play", card, location: "battlefield:0" });
        game.playerOne.play(card);
        game.settle({ triggerOrder: "listed" });
      }
      expect(game.card(card)).toMatchObject(
        decline ? { zone: "hand" } : { zone: "board", location: "p1:base", ready: false },
      );
    });
  it("requires printed Power even when Energy is ignored", () => {
    const game = setup({ hand: ["ogn-229-298", hwei], board: [{ cardId: herald }] });
    cast(game, "ogn-229-298", [[game.id("p1", herald, "board")]]);
    const card = game.id("p1", hwei, "hand");
    pick(game, [card]);
    game.playerOne.expectFailure({ type: "play", card });
    game.playerOne.power(runes.mind, 1);
    game.playerOne.play(card);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(card)).toMatchObject({
      zone: "board",
      location: "p1:base",
      ready: false,
    });
    expect(game.playerOne.state.power.mind).toBe(0);
  });
});
