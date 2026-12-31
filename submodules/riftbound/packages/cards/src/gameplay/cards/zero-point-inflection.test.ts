import { testRunes, runeBoard } from "../../../../engine/src/index.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  hasSuggestedAction,
  projectGame,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
const zero = "rad-069-167",
  unit = "ogn-219-298",
  gear = "ogn-090-298",
  spell = "rad-010-167",
  grabber = "ogn-099-298";
const runes = testRunes;
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}, sourceOwner: PlayerId = "p1") {
  const resources = () => runeBoard(16);
  return new RiftboundTestEngine(
    {
      p1: {
        ...p1,
        board: [...resources(), { cardId: zero, owner: sourceOwner }, ...(p1.board ?? [])],
      },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}
function settle(g: RiftboundTestEngine) {
  g.settle({ triggerOrder: "listed", maxActions: 100 });
}
function fund(g: RiftboundTestEngine, cardId: string, player: PlayerId = "p1") {
  if (g.state.priority !== player) g.pass();
  const c = getGameplayCard(cardId).cost;
  g.energy(player, c.energy);
  if (c.power) g.power(player, runes[c.domains[0] ?? "mind"], c.power);
}
function cast(
  g: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  const id = g.id(player, cardId, "hand");
  fund(g, cardId, player);
  g.asPlayer(player).play(id, { targets });
  settle(g);
  return id;
}
function collapse(g: RiftboundTestEngine) {
  expect(g.state.prompt).toMatchObject({ type: "targets", player: "p1" });
  const action = { type: "chooseTargets" as const, targets: [["p2"]] };
  expect(
    hasSuggestedAction(
      g.state,
      "p1",
      (suggestion) =>
        suggestion.type === "chooseTargets" &&
        suggestion.targets.length === 1 &&
        suggestion.targets[0]?.length === 1 &&
        suggestion.targets[0][0] === "p2",
    ),
  ).toBe(true);
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
  g.act("p1", action);
  settle(g);
}
function drawOne(g: RiftboundTestEngine) {
  g.energy("p1", 1);
  g.playerOne.activate(g.id("p1", grabber, "board"), 0, {
    costs: [g.state.players.p1.trash.slice(0, 3)],
  });
  settle(g);
}
function conquerDraw(hand: number, extra: PlayerFixture = {}) {
  const g = setup({
    hand: Array(hand).fill(unit),
    legend: "ogs-023-024",
    ...extra,
    board: [...Array.from({ length: 4 }, () => ({ cardId: unit })), ...(extra.board ?? [])],
  });
  const movers = g.ids("p1", unit, "board");
  g.playerOne.move(movers, "battlefield:0");
  settle(g);
  g.pass();
  g.pass();
  settle(g);
  return g;
}
describe("Zero Point Inflection", () => {
  it("enters as gear and draws two from its own successful play", () => {
    const g = new RiftboundTestEngine({
        p1: { hand: [zero], board: Array.from({ length: 14 }, () => ({ cardId: runes.mind })) },
      }),
      deck = g.state.players.p1.deck,
      id = cast(g, zero);
    expect(g.state.cards[id]).toMatchObject({ zone: "board", ready: true, location: "p1:base" });
    expect(g.state.players.p1.hand).toEqual(deck.slice(0, 2));
    expect(g.state.players.p1.cardsDrawnThisTurn).toBe(2);
  });
  it.each([unit, gear, spell])("draws two when its controller plays a %s card", (cardId) => {
    const g = setup({ hand: [cardId], board: [{ cardId: unit, ready: false }] }),
      deck = g.state.players.p1.deck;
    cast(g, cardId, cardId === spell ? [[g.id("p1", unit, "board")]] : []);
    expect(g.state.players.p1.hand).toEqual(deck.slice(0, 2));
    expect(g.state.players.p1.cardsDrawnThisTurn).toBe(2);
  });
  it("does not trigger on the token played by Burst", () => {
    const g = setup({ hand: ["ogn-094-298"] });
    cast(g, "ogn-094-298");
    g.playerOne.chooseLocation("p1:base");
    settle(g);
    expect(g.state.players.p1.cardsDrawnThisTurn).toBe(2);
    expect(g.ids("p1", "ogn-274-298", "board")).toHaveLength(1);
  });
  it("does not draw from an opponent's card play", () => {
    const g = setup({}, { hand: [unit] });
    g.playerOne.endTurn();
    settle(g);
    cast(g, unit, [], "p2");
    expect(g.state.players.p1.hand).toEqual([]);
    expect(g.state.players.p1.cardsDrawnThisTurn ?? 0).toBe(0);
  });
  it.each([7, 8, 9, 10])("checks the other hand cards for a one-card draw from %s", (size) => {
    const g = setup({
        hand: Array(size).fill(unit),
        trash: [unit, unit, unit],
        board: [{ cardId: grabber }],
      }),
      source = g.id("p1", zero, "board");
    drawOne(g);
    if (size < 9) {
      expect(g.state.prompt).toBeUndefined();
      expect(g.state.players.p1.hand).toHaveLength(size + 1);
      expect(g.state.cards[source].zone).toBe("board");
    } else {
      expect(g.state.players.p1.hand).toHaveLength(size + 1);
      collapse(g);
      expect(g.state.players.p1.hand).toEqual([]);
      expect(g.state.cards[source].zone).toBe("trash");
      expect(g.state.players.p2.points).toBe(1);
    }
  });
  it("does not count either card in Draw 2 as one of the nine other cards", () => {
    const g = conquerDraw(8);
    expect(g.state.players.p1.hand).toHaveLength(10);
    expect(g.state.players.p1.cardsDrawnThisTurn).toBe(2);
    expect(g.state.prompt).toBeUndefined();
    expect(g.ids("p1", zero, "board")).toHaveLength(1);
  });
  it("triggers once for a whole Draw 2 action with nine other cards", () => {
    const g = conquerDraw(9);
    expect(g.state.players.p1.hand).toHaveLength(11);
    collapse(g);
    expect(g.state.prompt).toBeUndefined();
    expect(g.state.players.p2.points).toBe(1);
    expect(g.state.players.p1.discardedThisTurn).toBe(11);
  });
  it("keeps a draw spanning burnout as one action", () => {
    const g = conquerDraw(9, { deck: [unit], trash: [unit, unit, unit] });
    expect(g.state.players.p1.hand).toHaveLength(11);
    expect(g.state.events.filter((e) => e.type === "burnout")).toHaveLength(1);
    expect(g.state.players.p2.points).toBe(1);
    collapse(g);
    expect(g.state.prompt).toBeUndefined();
    expect(g.state.players.p2.points).toBe(2);
  });
  it.each([true, false])(
    "handles selected inspection draws, including drawing nothing: %s",
    (eligible) => {
      const smith = "sfd-041-221",
        g = setup({
          hand: Array(9).fill(unit),
          deck: [eligible ? gear : unit, unit],
          board: [{ cardId: smith }],
        }),
        source = g.id("p1", zero, "board"),
        drawn = g.state.players.p1.deck[0];
      g.playerOne.move([g.id("p1", smith, "board")], "battlefield:0");
      settle(g);
      if (g.state.prompt?.type === "inspectDeck") {
        g.playerOne.chooseCards(eligible ? [drawn] : []);
        settle(g);
      }
      if (eligible) {
        expect(g.state.players.p1.hand).toHaveLength(10);
        collapse(g);
        expect(g.state.cards[source].zone).toBe("trash");
      } else {
        expect(g.state.players.p1.hand).toHaveLength(9);
        expect(g.state.prompt).toBeUndefined();
        expect(g.state.cards[source].zone).toBe("board");
      }
    },
  );
  it("handles a drawCards instruction without treating the deck reveal as a draw", () => {
    const witness = "rad-074-167",
      g = setup({
        hand: Array(9).fill(unit),
        deck: ["ogn-088-298", unit],
        board: [{ cardId: witness }],
      }),
      top = g.state.players.p1.deck[0];
    g.playerOne.move([g.id("p1", witness, "board")], "battlefield:0");
    settle(g);
    expect(g.state.players.p1.hand).toContain(top);
    expect(g.state.players.p1.cardsDrawnThisTurn).toBe(1);
    collapse(g);
    expect(g.state.players.p2.points).toBe(1);
  });
  it("uses the borrowed gear's controller for the hand and its owner for the trash", () => {
    const g = setup(
        { hand: Array(9).fill(unit), trash: [unit, unit, unit], board: [{ cardId: grabber }] },
        {},
        "p2",
      ),
      source = g.id("p1", zero, "board");
    drawOne(g);
    collapse(g);
    expect(g.state.players.p1.hand).toEqual([]);
    expect(g.state.players.p2.trash).toContain(source);
    expect(g.state.cards[source]).toMatchObject({ zone: "trash", owner: "p2", controller: "p2" });
    expect(g.state.players.p2.points).toBe(1);
  });
  it("applies ordinary restrictions on the chosen opponent gaining points", () => {
    const g = setup({
      hand: Array(9).fill(unit),
      trash: [unit, unit, unit],
      board: [{ cardId: grabber }, { cardId: "sfd-060-221", location: "battlefield:0" }],
    });
    drawOne(g);
    collapse(g);
    expect(g.state.players.p1.hand).toEqual([]);
    expect(g.ids("p1", zero, "trash")).toHaveLength(1);
    expect(g.state.players.p2.points).toBe(0);
  });
  it("does not leak hand identities through the collapse prompt", () => {
    const g = conquerDraw(9);
    expect(projectGame(g.state, "p2").players.p1.hand).toBeUndefined();
    expect(projectGame(g.state, "p2").prompt).toEqual({ type: "targets", player: "p1" });
    expect(projectGame(g.state, "p2").choiceCards).toBeUndefined();
  });
  it("locks the condition at the draw event and preserves multiple sources' independent triggers", () => {
    const g = conquerDraw(9, { board: [{ cardId: zero }] });
    collapse(g);
    collapse(g);
    expect(g.state.players.p1.hand).toEqual([]);
    expect(g.ids("p1", zero, "trash")).toHaveLength(2);
    expect(g.state.players.p2.points).toBe(2);
    expect(g.state.players.p1.discardedThisTurn).toBe(11);
  });
  it("rejects wrong-player, self-target and declined mandatory choices without mutation", () => {
    const g = conquerDraw(9),
      before = g.state;
    for (const [player, targets] of [
      ["p2", [["p2"]]],
      ["p1", [["p1"]]],
      ["p1", []],
    ] as const)
      g.asPlayer(player).expectFailure({
        type: "chooseTargets",
        targets: targets.map((group) => [...group]),
      });
    expect(g.state).toEqual(before);
    collapse(g);
  });
});
