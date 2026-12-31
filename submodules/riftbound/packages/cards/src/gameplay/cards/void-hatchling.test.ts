import { testRunes, runeBoard } from "../../../../engine/src/index.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  projectGame,
  suggestedActions,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
const hatchling = "sfd-018-221";
const titan = "sfd-175-221",
  unit = "ogn-219-298",
  rush = "sfd-188-221";
const runes = testRunes;
function setup(p1: PlayerFixture, p2: PlayerFixture = {}, count = 1) {
  const resources = () => runeBoard(12);
  return new RiftboundTestEngine(
    {
      p1: {
        ...p1,
        board: [
          ...resources(),
          ...Array.from({ length: count }, () => ({ cardId: hatchling })),
          ...(p1.board ?? []),
        ],
      },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}
function settle(game: RiftboundTestEngine) {
  game.settle({ triggerOrder: "listed", maxActions: 100 });
}
function play(
  game: RiftboundTestEngine,
  card: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  const cost = getGameplayCard(card).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
  game.asPlayer(player).play(game.id(player, card, "hand"), { targets });
  settle(game);
}

function predict(game: RiftboundTestEngine, recycle = false, player: PlayerId = "p1") {
  const prompt = game.state.prompt;
  if (prompt?.type !== "cards" || prompt.reason !== "predict")
    throw new Error("Expected a pre-reveal look");
  game.asPlayer(player).chooseCards(recycle ? [...prompt.options] : []);
  settle(game);
}
const reveals = (game: RiftboundTestEngine) =>
  game.state.events.filter((event) => event.type === "revealed").map((event) => event.card);

describe("Void Hatchling pre-reveal replacement", () => {
  it("keeps its look private and can keep the top card for the original reveal", () => {
    const game = setup({ hand: [rush], deck: [titan, unit, "ogn-049-298"] });
    const original = game.state.players.p1.deck;
    play(game, rush);
    expect(reveals(game)).toEqual([]);
    expect(game.state.players.p1.energy).toBe(0);
    expect(projectGame(game.state, "p1").choiceCards?.map((card) => card.id)).toEqual([
      original[0],
    ]);
    for (const viewer of ["p2", undefined] as const) {
      const view = projectGame(game.state, viewer);
      expect(JSON.stringify(view)).not.toContain(titan);
      expect(JSON.stringify(view)).not.toContain(`"${original[0]}"`);
      expect(view.choiceCards).toBeUndefined();
    }
    predict(game);
    expect(reveals(game)).toEqual(original.slice(0, 2));
    expect(game.state.players.p1.energy).toBe(2);
    expect(game.state.prompt?.type).toBe("inspectDeck");
  });
  it("recomputes a batch after recycling instead of revealing the old top card", () => {
    const game = setup({ hand: [rush], deck: [unit, titan, "ogn-049-298"] });
    const original = game.state.players.p1.deck;
    play(game, rush);
    predict(game, true);
    expect(reveals(game)).toEqual(original.slice(1));
    expect(game.state.players.p1.energy).toBe(2);
    game.playerOne.chooseCards([]);
    settle(game);
    expect(game.state.players.p1.hand).toEqual(original.slice(1));
    expect(game.state.players.p1.deck).toEqual([original[0]]);
    expect(
      game.state.events.filter((event) => event.type === "recycled" && !event.card),
    ).toHaveLength(1);
  });
  it("looking at Undertitan and recycling it without revealing it adds no Energy", () => {
    const game = setup({ hand: [rush], deck: [titan, unit, "ogn-049-298"] });
    const original = game.state.players.p1.deck;
    play(game, rush);
    predict(game, true);
    expect(reveals(game)).toEqual(original.slice(1));
    expect(game.state.players.p1.energy).toBe(0);
  });
  it("applies each Hatchling once to the whole reveal instruction", () => {
    const game = setup({ hand: [rush], deck: [unit, "ogn-049-298", titan, "ogn-044-298"] }, {}, 2);
    const original = game.state.players.p1.deck;
    play(game, rush);
    predict(game, true);
    expect(projectGame(game.state, "p1").choiceCards?.map((card) => card.id)).toEqual([
      original[1],
    ]);
    expect(reveals(game)).toEqual([]);
    predict(game, true);
    expect(reveals(game)).toEqual(original.slice(2));
    expect(game.state.events.filter((event) => event.type === "lookedAtDeck")).toHaveLength(2);
    expect(
      game.state.events.filter((event) => event.type === "recycled" && !event.card),
    ).toHaveLength(2);
  });
  it("multiple Hatchlings may inspect and keep the same top card independently", () => {
    const game = setup({ hand: [rush], deck: [titan, unit] }, {}, 2);
    play(game, rush);
    predict(game);
    predict(game);
    expect(game.state.players.p1.energy).toBe(2);
    expect(reveals(game)).toHaveLength(2);
    expect(game.state.events.filter((event) => event.type === "lookedAtDeck")).toHaveLength(2);
  });
  it("does not create a choice or burn out on an empty deck", () => {
    const game = setup({ hand: [rush], deck: [] });
    play(game, rush);
    expect(game.state.prompt).toBeUndefined();
    expect(reveals(game)).toEqual([]);
    expect(game.state.events.some((event) => event.type === "burnout")).toBe(false);
  });
  it("recycling the only card still reveals that card once", () => {
    const game = setup({ hand: [rush], deck: [titan] });
    const id = game.state.players.p1.deck[0];
    play(game, rush);
    predict(game, true);
    expect(reveals(game)).toEqual([id]);
    expect(game.state.players.p1.energy).toBe(2);
  });
  it("does not replace a private look from Stacked Deck", () => {
    const game = setup({ hand: ["ogn-183-298"], deck: [titan, unit] });
    play(game, "ogn-183-298");
    expect(game.state.prompt?.type).toBe("inspectDeck");
    expect(game.state.suspendedAction).toBeUndefined();
    expect(reveals(game)).toEqual([]);
    expect(game.state.players.p1.energy).toBe(0);
  });
  it("does not apply from the hand or replace an opponent's own reveal", () => {
    const game = setup(
      { hand: [rush, hatchling], deck: [titan, unit] },
      { board: [{ cardId: hatchling }] },
      0,
    );
    play(game, rush);
    expect(game.state.prompt?.type).toBe("inspectDeck");
    expect(game.state.players.p1.energy).toBe(2);
    expect(game.state.events.some((event) => event.type === "lookedAtDeck")).toBe(false);
  });
  it("Blind Fury lets the opponent prepare the reveal of their own deck", () => {
    const game = setup(
      { hand: ["ogn-025-298"] },
      { deck: [unit, titan], board: [{ cardId: hatchling }] },
      0,
    );
    const original = game.state.players.p2.deck;
    play(game, "ogn-025-298");
    expect(game.state.prompt).toMatchObject({ type: "cards", player: "p2" });
    game.playerOne.expectFailure({ type: "chooseCards", cards: [] });
    predict(game, true, "p2");
    expect(reveals(game)).toEqual([original[1]]);
    expect(game.state.players.p2.energy).toBe(2);
    expect(game.state.prompt).toMatchObject({ type: "finalizePlay", player: "p1" });
  });
  it("resumes reveal-until-unit using the changed deck", () => {
    const game = setup({ deck: [unit, "ogn-095-298", titan], board: [{ cardId: "ogn-160-298" }] });
    const original = game.state.players.p1.deck;
    game.playerOne.endTurn();
    settle(game);
    predict(game, true);
    expect(reveals(game)).toEqual(original.slice(1));
    expect(game.state.prompt).toMatchObject({ type: "finalizePlay", player: "p1" });
  });
  it("Nocturne can banish during the private look before the original reveal", () => {
    const game = setup({ hand: [rush], deck: ["ogn-194-298", titan, unit] });
    const original = game.state.players.p1.deck;
    play(game, rush);
    expect(game.state.prompt?.type).toBe("inspectReplacement");
    expect(projectGame(game.state, "p1").choiceCards?.map((card) => card.id)).toEqual([
      original[0],
    ]);
    for (const viewer of ["p2", undefined] as const) {
      const view = projectGame(game.state, viewer);
      expect(view.prompt).toMatchObject({ type: "cards", player: "p1" });
      expect(JSON.stringify(view)).not.toContain("ogn-194-298");
      expect(JSON.stringify(view)).not.toContain(`"${original[0]}"`);
    }
    game.playerOne.inspectReplacement(original[0], "banish");
    settle(game);
    expect(reveals(game)).toEqual(original.slice(1));
    expect(game.state.cards[original[0]].zone).toBe("banished");
    expect(game.state.players.p1.energy).toBe(2);
  });
  it("keeping Nocturne offers the recycle and then his separate reveal replacement", () => {
    const game = setup({ hand: [rush], deck: ["ogn-194-298", unit] });
    const nocturne = game.state.players.p1.deck[0];
    play(game, rush);
    game.playerOne.inspectReplacement(nocturne, "keep");
    settle(game);
    predict(game);
    expect(reveals(game)).toContain(nocturne);
    expect(game.state.prompt?.type).toBe("inspectReplacement");
    game.playerOne.inspectReplacement(nocturne, "banish");
    settle(game);
    expect(game.state.cards[nocturne].zone).toBe("banished");
    expect(game.state.prompt?.type).toBe("inspectDeck");
  });
  it("Nocturne's pending play survives the parent reveal and can spend Undertitan Energy", () => {
    const game = setup({ hand: [rush], deck: ["ogn-194-298", titan, unit] });
    const nocturne = game.state.players.p1.deck[0];
    play(game, rush);
    game.playerOne.inspectReplacement(nocturne, "play");
    settle(game);
    expect(game.state.players.p1.energy).toBe(2);
    expect(game.state.prompt?.type).toBe("inspectDeck");
    game.playerOne.chooseCards([]);
    settle(game);
    expect(game.state.prompt?.type).toBe("finalizePlay");
    game.power("p1", runes.fury);
    game.playerOne.play(nocturne);
    settle(game);
    expect(game.state.cards[nocturne].zone).toBe("board");
    expect(game.state.players.p1.energy).toBe(2);
  });
  it("a selected gear reveal also prepares the deck without changing the selected gear", () => {
    const game = setup({ hand: ["sfd-058-221"], deck: [unit, "sfd-095-221", titan] });
    const original = game.state.players.p1.deck;
    play(game, "sfd-058-221");
    expect(game.state.prompt?.type).toBe("inspectDeck");
    game.playerOne.chooseCards([original[1]]);
    settle(game);
    expect(reveals(game)).toEqual([]);
    predict(game, true);
    expect(reveals(game)).toEqual([original[1]]);
    expect(game.state.cards[original[1]].zone).toBe("hand");
    expect(game.state.players.p1.energy).toBe(0);
  });
  it("a Nocturne queued during a selected-gear reveal is not recycled with the remainder", () => {
    const game = setup({ hand: ["sfd-058-221"], deck: ["ogn-194-298", "sfd-095-221", unit] });
    const original = game.state.players.p1.deck;
    play(game, "sfd-058-221");
    game.playerOne.inspectReplacement(original[0], "keep");
    settle(game);
    game.playerOne.chooseCards([original[1]]);
    settle(game);
    game.playerOne.inspectReplacement(original[0], "play");
    settle(game);
    expect(game.state.cards[original[1]].zone).toBe("hand");
    expect(game.state.cards[original[0]].zone).toBe("chain");
    expect(game.state.prompt?.type).toBe("finalizePlay");
    game.power("p1", runes.order);
    game.playerOne.play(original[0]);
    settle(game);
    expect(game.state.cards[original[0]].zone).toBe("board");
    expect(game.state.players.p1.deck).toEqual([original[2]]);
  });
  it("can recycle the selected top gear and still reveal and draw that specific gear", () => {
    const game = setup({ hand: ["sfd-058-221"], deck: ["sfd-095-221", unit] });
    const gear = game.state.players.p1.deck[0];
    play(game, "sfd-058-221");
    game.playerOne.chooseCards([gear]);
    settle(game);
    predict(game, true);
    expect(reveals(game)).toEqual([gear]);
    expect(game.state.cards[gear].zone).toBe("hand");
  });
  it("Nocturne leaving a one-card deck completes the original reveal without burnout", () => {
    const game = setup({ hand: [rush], deck: ["ogn-194-298"] });
    const nocturne = game.state.players.p1.deck[0];
    play(game, rush);
    game.playerOne.inspectReplacement(nocturne, "play");
    settle(game);
    expect(reveals(game)).toEqual([]);
    expect(game.state.events.some((event) => event.type === "burnout")).toBe(false);
    expect(game.state.prompt).toMatchObject({ type: "finalizePlay", player: "p1" });
  });
  it("does not treat rune reveals as Main Deck card reveals", () => {
    const game = setup(
      { deck: [titan], runeDeck: [runes.calm], board: [{ cardId: "ogn-200-298" }] },
      {
        board: [{ cardId: "ogn-088-298", location: "battlefield:0" }],
      },
    );
    const rune = game.state.players.p1.runeDeck[0];
    game.playerOne.move([game.id("p1", "ogn-200-298")], "battlefield:0");
    settle(game);
    expect(reveals(game)).toEqual([rune]);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.events.some((event) => event.type === "lookedAtDeck")).toBe(false);
  });
  it("replaying a later Hatchling choice does not queue Nocturne or apply the earlier replacement twice", () => {
    const game = setup({ hand: [rush], deck: ["ogn-194-298", titan, unit, "ogn-049-298"] }, {}, 2);
    const original = game.state.players.p1.deck;
    play(game, rush);
    game.playerOne.inspectReplacement(original[0], "play");
    settle(game);
    expect(game.state.prompt).toMatchObject({ type: "cards", options: [original[1]] });
    const saved = game.state;
    const action = { type: "chooseCards" as const, cards: [original[1]] };
    expect(applyAction(JSON.parse(JSON.stringify(saved)), "p1", action)).toEqual(
      applyAction(saved, "p1", action),
    );
    game.act("p1", action);
    settle(game);
    expect(game.state.pendingPlays).toHaveLength(1);
    expect(game.state.events.filter((event) => event.type === "banished")).toHaveLength(1);
    expect(
      game.state.events.filter((event) => event.type === "recycled" && !event.card),
    ).toHaveLength(1);
    expect(reveals(game)).toEqual(original.slice(2));
    expect(game.state.players.p1.energy).toBe(0);
  });
  it("suggests both choices and preserves a suspended look through JSON continuation", () => {
    const game = setup({ hand: [rush], deck: [unit, titan, "ogn-049-298"] });
    const original = game.state.players.p1.deck;
    play(game, rush);
    const before = game.state;
    expect([...suggestedActions(before, "p1")]).toEqual(
      expect.arrayContaining([
        { type: "chooseCards", cards: [] },
        { type: "chooseCards", cards: [original[0]] },
      ]),
    );
    for (const cards of [[original[1]], [original[0], original[0]]])
      game.playerOne.expectFailure({ type: "chooseCards", cards });
    game.playerOne.expectFailure({
      type: "rune",
      card: game.id("p1", runes.fury, "board"),
      mode: "energy",
    });
    expect(game.state).toEqual(before);
    const action = { type: "chooseCards" as const, cards: [original[0]] };
    expect(applyAction(JSON.parse(JSON.stringify(before)), "p1", action)).toEqual(
      applyAction(before, "p1", action),
    );
    game.act("p1", action);
    settle(game);
    expect(
      game.state.events.filter((event) => event.type === "recycled" && !event.card),
    ).toHaveLength(1);
    expect(game.state.players.p1.energy).toBe(2);
    expect(game.state.suspendedAction).toBeUndefined();
  });
});
