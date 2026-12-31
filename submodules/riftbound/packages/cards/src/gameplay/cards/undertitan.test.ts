import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  projectGame,
  testRunes,
  runeBoard,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
const titan = "sfd-175-221",
  unit = "ogn-219-298",
  rush = "sfd-188-221";
const runes = testRunes;
function setup(p1: PlayerFixture, p2: PlayerFixture = {}) {
  const resources = () => runeBoard(12);
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function play(
  game: RiftboundTestEngine,
  card: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  const cost = getGameplayCard(card).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
  game.asPlayer(player).play(game.id(player, card, "hand"), { targets });
  game.settle({ triggerOrder: "listed" });
}

describe("Undertitan", () => {
  it("gives all other friendly units +2 Might until end of turn, without targeting them", () => {
    const game = setup(
      {
        hand: [titan],
        board: [
          { cardId: unit },
          { cardId: "ogn-044-298", location: "battlefield:0" },
          { cardId: "ogn-271-298" },
          { cardId: "sfd-095-221" },
        ],
      },
      { board: [{ cardId: unit, location: "battlefield:1" }] },
    );
    const own = [unit, "ogn-044-298", "ogn-271-298"].map((card) => game.id("p1", card, "board"));
    const before = own.map((id) => game.might(id));
    play(game, titan);
    own.forEach((id, index) => expect(game.might(id)).toBe(before[index] + 2));
    expect(game.might(game.id("p1", titan, "board"))).toBe(5);
    expect(game.might(game.id("p2", unit, "board"))).toBe(4);
    expect(game.card(game.id("p1", "sfd-095-221")).modifiers).toEqual([]);
    expect(game.state.events.some((event) => event.type === "targeted")).toBe(false);
    expect(game.playerOne.state.energy).toBe(0);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    own.forEach((id, index) => expect(game.might(id)).toBe(before[index]));
  });
  it("its play trigger still buffs others when Undertitan leaves in response", () => {
    const game = setup({ hand: [titan, "ogn-104-298"], board: [{ cardId: unit }] });
    const cost = getGameplayCard(titan).cost;
    game.playerOne.energy(cost.energy);
    game.playerOne.power(runes.order);
    const source = game.id("p1", titan, "hand");
    game.playerOne.play(source);
    expect(game.state.chain).toHaveLength(1);
    play(game, "ogn-104-298", [[source]]);
    expect(game.card(source).zone).toBe("hand");
    expect(game.might(game.id("p1", unit, "board"))).toBe(6);
  });
  it.each([1, 2])("%i revealed Undertitans add Energy before the reveal selection", (count) => {
    const game = setup({ hand: [rush], deck: [...Array<string>(count).fill(titan), unit] });
    const originals = game.playerOne.state.deck;
    play(game, rush);
    expect(game.state.prompt?.type).toBe("inspectDeck");
    expect(game.playerOne.state.energy).toBe(2 * count);
    expect(game.playerTwo.state.energy).toBe(0);
    expect(game.state.chain).toHaveLength(0);
    expect(game.state.events.filter((event) => event.type === "revealed")).toHaveLength(2);
    game.playerOne.chooseCards([]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.hand).toEqual(originals.slice(0, 2));
    expect(game.playerOne.state.energy).toBe(2 * count);
  });
  it("can spend reveal Energy on the play queued by Void Rush", () => {
    const game = setup({ hand: [rush], deck: [titan, titan, unit], board: [{ cardId: unit }] });
    const chosen = game.playerOne.state.deck[0];
    play(game, rush);
    expect(game.playerOne.state.energy).toBe(4);
    game.playerOne.chooseCards([chosen]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt?.type).toBe("finalizePlay");
    game.playerOne.expectFailure({ type: "play", card: chosen });
    game.playerOne.power(runes.order);
    game.playerOne.play(chosen);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(chosen).zone).toBe("board");
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.might(game.id("p1", unit, "board"))).toBe(6);
  });
  it("credits the owner when Blind Fury reveals and plays the opponent's Undertitan", () => {
    const game = setup(
      { hand: ["ogn-025-298"], board: [{ cardId: unit }] },
      {
        deck: [titan, unit],
        board: [{ cardId: unit }],
      },
    );
    const stolen = game.playerTwo.state.deck[0];
    play(game, "ogn-025-298");
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.playerTwo.state.energy).toBe(2);
    expect(game.state.prompt?.type).toBe("finalizePlay");
    game.playerOne.play(stolen);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(stolen)).toMatchObject({
      owner: "p2",
      controller: "p1",
      zone: "board",
    });
    expect(game.might(game.id("p1", unit, "board"))).toBe(6);
    expect(game.might(game.id("p2", unit, "board"))).toBe(4);
  });
  it("private inspection does not add Energy or expose Undertitan to the opponent", () => {
    const game = setup({ hand: ["ogn-183-298"], deck: [titan, unit, "ogn-049-298"] });
    const source = game.playerOne.state.deck[0];
    play(game, "ogn-183-298");
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.state.events.some((event) => event.type === "revealed")).toBe(false);
    expect(JSON.stringify(projectGame(game.state, "p2"))).not.toContain(titan);
    game.playerOne.chooseCards([source]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(source).zone).toBe("hand");
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("Vision can recycle Undertitan without revealing it or adding Energy", () => {
    const game = setup({ hand: ["ogn-174-298"], deck: [titan, unit] });
    const source = game.playerOne.state.deck[0];
    play(game, "ogn-174-298");
    expect(game.state.prompt).toMatchObject({ type: "cards", reason: "predict" });
    game.playerOne.chooseCards([source]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.state.events.some((event) => event.type === "revealed")).toBe(false);
    expect(game.playerOne.state.deck.at(-1)).toBe(source);
  });
  it("revealing Undertitan from a hand does not add Energy", () => {
    const game = setup({ hand: ["ogn-192-298"] }, { hand: [titan] });
    play(game, "ogn-192-298");
    expect(
      game.state.events.some((event) => event.type === "revealed" && event.cardId === titan),
    ).toBe(true);
    expect(game.playerTwo.state.energy).toBe(0);
    game.playerOne.chooseCards([game.id("p2", titan, "hand")]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerTwo.state.energy).toBe(0);
  });
  it("drawing Undertitan at the start of a turn does not reveal it or add Energy", () => {
    const game = setup({ deck: [titan, unit] });
    const source = game.playerOne.state.deck[0];
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(game.card(source).zone).toBe("hand");
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.state.events.some((event) => event.type === "revealed")).toBe(false);
  });
  it("a reveal followed by recycling still adds Energy immediately", () => {
    const game = setup({ deck: [titan, unit], board: [{ cardId: "sfd-041-221" }] });
    const source = game.playerOne.state.deck[0];
    game.playerOne.move([game.id("p1", "sfd-041-221")], "battlefield:0");
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.energy).toBe(2);
    expect(game.playerOne.state.deck.at(-1)).toBe(source);
    expect(game.playerOne.state.hand).toEqual([]);
  });
  it("an optional reveal adds nothing when declined", () => {
    const game = setup(
      { deck: [titan, unit], board: [{ cardId: "sfd-170-221" }] },
      {
        board: [{ cardId: "ogn-088-298", location: "battlefield:0" }],
      },
    );
    game.playerOne.move([game.id("p1", "sfd-170-221")], "battlefield:0");
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
    game.playerOne.chooseTargets([], { payCost: false });
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.state.events.some((event) => event.type === "revealed")).toBe(false);
  });
  it("Nocturne's inspection choice does not repeat Energy already added by the reveal", () => {
    const game = setup({ hand: [rush], deck: [titan, "ogn-194-298", unit] });
    const nocturne = game.playerOne.state.deck[1];
    play(game, rush);
    expect(game.state.prompt?.type).toBe("inspectReplacement");
    expect(game.playerOne.state.energy).toBe(2);
    game.playerOne.inspectReplacement(nocturne, "keep");
    expect(game.state.prompt?.type).toBe("inspectDeck");
    expect(game.playerOne.state.energy).toBe(2);
    game.playerOne.chooseCards([]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.energy).toBe(2);
  });
  it("countering the reveal spell prevents the reveal and its Energy", () => {
    const game = setup({ hand: [rush], deck: [titan, unit] }, { hand: ["ogn-064-298"] });
    const cost = getGameplayCard(rush).cost;
    game.playerOne.energy(cost.energy);
    if (cost.power) game.playerOne.power(runes[cost.domains[0]], cost.power);
    const spell = game.id("p1", rush, "hand");
    game.playerOne.play(spell);
    game.pass();
    play(game, "ogn-064-298", [[spell]], "p2");
    expect(game.card(spell).zone).toBe("trash");
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.state.events.some((event) => event.type === "revealed")).toBe(false);
  });
  it("JSON continuation and rejected selections do not add the reveal Energy twice", () => {
    const game = setup({ hand: [rush], deck: [titan, unit] });
    play(game, rush);
    const before = game.state;
    game.playerTwo.expectFailure({ type: "chooseCards", cards: [] });
    expect(game.state).toEqual(before);
    const action = { type: "chooseCards" as const, cards: [] };
    expect(applyAction(JSON.parse(JSON.stringify(before)), "p1", action)).toEqual(
      applyAction(before, "p1", action),
    );
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.energy).toBe(2);
  });
});
