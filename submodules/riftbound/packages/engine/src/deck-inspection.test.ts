import { testRunes as runeIds, runeBoard } from "./test-fixtures.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, suggestedActions, projectGame } from "./index.ts";
import type { PlayerId } from "./index.ts";
const fields = ["ogn-280-298", "ogn-297-298"];
function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(id).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runeIds[cost.domains[0]], cost.power);
}
function play(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  fund(game, id, player);
  game.asPlayer(player).play(game.id(player, id, "hand"), { targets });
}

describe("deck inspection and effect-driven plays", () => {
  it("Stacked Deck privately inspects three cards and recycles only the unselected ones", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-183-298"],
          board: runeBoard(12),
          deck: ["ogn-219-298", "ogn-049-298", "ogn-096-298", "ogn-013-298"],
        },
      },
      fields,
    );
    const original = game.playerOne.state.deck;
    play(game, "ogn-183-298");
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({
      type: "inspectDeck",
      player: "p1",
      cards: original.slice(0, 3),
    });
    expect(game.playerOne.state.deck).toEqual(original);
    expect(projectGame(game.state, "p1").choiceCards?.map((c) => c.id)).toEqual(
      original.slice(0, 3),
    );
    for (const viewer of ["p2", undefined] as const) {
      const view = projectGame(game.state, viewer);
      expect(view.choiceCards).toBeUndefined();
      for (const id of original) expect(JSON.stringify(view)).not.toContain(`"${id}"`);
    }
    const before = game.state;
    game.playerOne.expectFailure({ type: "chooseCards", cards: [] });
    game.playerOne.expectFailure({ type: "chooseCards", cards: [original[3]] });
    game.playerTwo.expectFailure({ type: "chooseCards", cards: [original[1]] });
    expect(game.state).toEqual(before);
    game.playerOne.chooseCards([original[1]]);
    expect(game.playerOne.state.hand).toEqual([original[1]]);
    expect(game.playerOne.state.deck[0]).toBe(original[3]);
    expect(new Set(game.playerOne.state.deck.slice(1))).toEqual(
      new Set([original[0], original[2]]),
    );
    expect(game.state.events.filter((e) => e.type === "draw")).toHaveLength(0);
    expect(game.playerOne.state.played).toBe(1);
  });

  for (const deck of [[], ["ogn-219-298"]])
    it(`an inspection of a short deck does not burn out (size=${deck.length})`, () => {
      const game = new RiftboundTestEngine(
        { p1: { hand: ["ogn-183-298"], board: runeBoard(12), deck } },
        fields,
      );
      play(game, "ogn-183-298");
      game.settle({ triggerOrder: "listed" });
      expect(game.playerOne.state.hand).toHaveLength(deck.length);
      expect(game.state.events.filter((e) => e.type === "burnout")).toHaveLength(0);
      expect(game.playerTwo.state.points).toBe(0);
    });

  it("Reinforce chooses a unit during resolution, recycles the rest, and discounts only Energy", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-062-298"],
          board: runeBoard(12),
          deck: ["ogn-162-298", "ogn-095-298", "ogn-219-298"],
        },
      },
      fields,
    );
    const original = game.playerOne.state.deck,
      unit = original[0];
    play(game, "ogn-062-298");
    game.settle({ triggerOrder: "listed" });
    game.playerOne.expectFailure({ type: "chooseCards", cards: [original[1]] });
    game.playerOne.chooseCards([unit]);
    expect(game.state.prompt).toMatchObject({ type: "finalizePlay", player: "p1" });
    expect(new Set(game.playerOne.state.deck)).toEqual(new Set(original.slice(1)));
    expect(game.state.pendingPlays?.[0]).toMatchObject({
      energyDiscount: 5,
      original: { zone: "banished" },
    });
    game.playerOne.expectFailure({ type: "play", card: unit });
    game.playerOne.power(runeIds.body);
    game.playerOne.play(unit);
    expect(game.card(unit)).toMatchObject({ zone: "board", ready: false });
    expect(game.playerOne.state.power.body).toBe(0);
    expect(game.playerOne.state.energy).toBe(0);
  });

  it("Reinforce may decline its selection and recycle every inspected card", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-062-298"], board: runeBoard(12), deck: ["ogn-219-298", "ogn-049-298"] } },
      fields,
    );
    const original = game.playerOne.state.deck;
    play(game, "ogn-062-298");
    game.settle({ triggerOrder: "listed" });
    expect([...suggestedActions(game.state, "p1")]).toContainEqual({
      type: "chooseCards",
      cards: [],
    });
    game.playerOne.chooseCards([]);
    expect(new Set(game.playerOne.state.deck)).toEqual(new Set(original));
    expect(game.state.pendingPlays ?? []).toEqual([]);
  });

  it("Dazzling Aurora publicly reveals through the first unit and stops before the next card", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [{ cardId: "ogn-160-298" }],
          deck: ["ogn-095-298", "ogn-050-298", "ogn-162-298", "ogn-219-298"],
        },
      },
      fields,
    );
    const original = game.playerOne.state.deck;
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt?.type).toBe("finalizePlay");
    expect(game.playerOne.state.deck[0]).toBe(original[3]);
    expect(game.state.events.filter((e) => e.type === "revealed").map((e) => e.card)).toEqual(
      original.slice(0, 3),
    );
    expect(
      projectGame(game.state, "p2").events.find(
        (e) => e.type === "revealed" && e.card === original[0],
      )?.cardId,
    ).toBe("ogn-095-298");
    game.playerOne.play(original[2]);
    expect(game.card(original[2])).toMatchObject({ zone: "board", controller: "p1" });
    expect(game.state.turnPlayer).toBe("p2");
  });

  it("Dazzling Aurora with no unit reveals and recycles the whole deck without burning out", () => {
    const game = new RiftboundTestEngine(
      { p1: { board: [{ cardId: "ogn-160-298" }], deck: ["ogn-095-298", "ogn-050-298"] } },
      fields,
    );
    const original = game.playerOne.state.deck;
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(new Set(game.playerOne.state.deck)).toEqual(new Set(original));
    expect(game.state.events.filter((e) => e.type === "revealed")).toHaveLength(2);
    expect(game.state.events.filter((e) => e.type === "burnout")).toHaveLength(0);
    expect(game.state.pendingPlays ?? []).toEqual([]);
  });

  it("Blind Fury plays the opponent's top card under the caster's control while preserving ownership", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-025-298", "ogn-229-298"], board: runeBoard(12) },
        p2: { deck: ["ogn-219-298", "ogn-049-298"] },
      },
      fields,
    );
    const unit = game.playerTwo.state.deck[0];
    play(game, "ogn-025-298");
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({ type: "finalizePlay", player: "p1" });
    expect(game.card(unit)).toMatchObject({ owner: "p2", controller: "p1", zone: "chain" });
    game.playerOne.play(unit);
    expect(game.card(unit).location).toBe("p1:base");
    play(game, "ogn-229-298", [[unit]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerTwo.state.trash).toContain(unit);
    expect(game.playerOne.state.trash).not.toContain(unit);
  });

  it("a card revealed by Blind Fury that cannot finalize remains banished", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-025-298"], board: runeBoard(12) }, p2: { deck: ["ogn-208-298"] } },
      fields,
    );
    const unit = game.playerTwo.state.deck[0];
    play(game, "ogn-025-298");
    game.settle({ triggerOrder: "listed" });
    game.playerOne.expectFailure({ type: "play", card: unit });
    game.playerOne.cancelPlay();
    expect(game.card(unit)).toMatchObject({
      zone: "banished",
      owner: "p2",
      controller: "p2",
    });
  });

  it("Promising Future has private choices by each player, then opponent-first pending plays", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-115-298"], board: runeBoard(12), deck: ["ogn-219-298", "ogn-049-298"] },
        p2: { board: runeBoard(12), deck: ["ogn-162-298", "ogn-219-298"] },
      },
      fields,
    );
    const first = game.playerOne.state.deck[0],
      second = game.playerTwo.state.deck[0];
    play(game, "ogn-115-298");
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({ type: "inspectDeck", player: "p1" });
    game.playerOne.chooseCards([first]);
    expect(game.card(first).zone).toBe("banished");
    expect(game.state.pendingPlays ?? []).toEqual([]);
    expect(game.state.prompt).toMatchObject({ type: "inspectDeck", player: "p2" });
    expect(projectGame(game.state, "p1").choiceCards).toBeUndefined();
    game.playerTwo.chooseCards([second]);
    expect(game.state.pendingPlays?.map((p) => p.controller)).toEqual(["p2", "p1"]);
    game.playerOne.expectFailure({ type: "play", card: first });
    game.playerTwo.expectFailure({ type: "play", card: second });
    game.playerTwo.power(runeIds.body);
    game.playerTwo.play(second);
    expect(game.state.prompt).toMatchObject({ type: "finalizePlay", player: "p1" });
    game.playerOne.play(first);
    expect(game.card(first).zone).toBe("board");
    expect(game.card(second).zone).toBe("board");
    expect(game.state.pendingPlays).toEqual([]);
  });
  it("Reinforce's pending play precedes recycle triggers and still pays Energy above the discount", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-062-298"],
          board: [...runeBoard(12), { cardId: "ogn-235-298" }],
          deck: ["ogn-088-298", "ogn-095-298"],
        },
      },
      fields,
    );
    const unit = game.playerOne.state.deck[0];
    play(game, "ogn-062-298");
    game.settle({ triggerOrder: "listed" });
    game.playerOne.chooseCards([unit]);
    expect(game.state.prompt?.type).toBe("finalizePlay");
    expect(game.state.triggers).toHaveLength(1);
    game.playerOne.expectFailure({ type: "play", card: unit });
    game.playerOne.energy(1);
    game.playerOne.expectFailure({ type: "play", card: unit });
    game.playerOne.energy(1);
    game.playerOne.play(unit);
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.chooseTargets([[unit]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(unit).buff).toBe(1);
  });

  it("Reinforce can pay Accelerate on top of its discounted play", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-062-298"], board: runeBoard(12), deck: ["ogn-075-298"] } },
      fields,
    );
    const unit = game.playerOne.state.deck[0];
    play(game, "ogn-062-298");
    game.settle({ triggerOrder: "listed" });
    game.playerOne.chooseCards([unit]);
    game.playerOne.energy(2);
    game.playerOne.power(runeIds.calm);
    game.playerOne.expectFailure({ type: "play", card: unit, accelerate: true });
    game.playerOne.energy(1);
    game.playerOne.play(unit, { accelerate: true });
    expect(game.card(unit).ready).toBe(true);
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.playerOne.state.power.calm).toBe(0);
  });

  it("Reinforce without a unit recycles its inspected cards without a selection prompt", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-062-298"], board: runeBoard(12), deck: ["ogn-095-298", "ogn-050-298"] } },
      fields,
    );
    const original = game.playerOne.state.deck;
    play(game, "ogn-062-298");
    game.settle({ triggerOrder: "listed" });
    expect(new Set(game.playerOne.state.deck)).toEqual(new Set(original));
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.pendingPlays ?? []).toEqual([]);
  });

  it("a spell played by Blind Fury finalizes its choices after the parent finishes and can be countered", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-025-298"], board: [...runeBoard(12), { cardId: "ogn-219-298" }] },
        p2: { hand: ["ogn-045-298"], board: runeBoard(12), deck: ["ogn-095-298"] },
      },
      fields,
    );
    const spell = game.playerTwo.state.deck[0],
      unit = game.id("p1", "ogn-219-298", "board");
    play(game, "ogn-025-298");
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.played).toBe(1);
    game.playerOne.expectFailure({ type: "play", card: spell });
    game.playerOne.play(spell, { targets: [[unit]] });
    expect(game.state.chain).toHaveLength(1);
    game.pass();
    play(game, "ogn-045-298", [[spell]], "p2");
    game.settle({ triggerOrder: "listed" });
    expect(game.playerTwo.state.trash).toContain(spell);
    expect(game.playerOne.state.hand).toHaveLength(0);
    expect(game.card(unit).modifiers).toEqual([]);
  });

  it("Promising Future waits for both inspections before finalizing recycle triggers ahead of its plays", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-115-298"],
          board: [...runeBoard(12), { cardId: "ogn-235-298" }],
          deck: ["ogn-219-298", "ogn-049-298"],
        },
        p2: { deck: ["ogn-219-298", "ogn-049-298"] },
      },
      fields,
    );
    const first = game.playerOne.state.deck[0],
      second = game.playerTwo.state.deck[0];
    play(game, "ogn-115-298");
    game.settle({ triggerOrder: "listed" });
    game.playerOne.chooseCards([first]);
    expect(game.state.prompt).toMatchObject({ type: "inspectDeck", player: "p2" });
    expect(game.state.triggers).toHaveLength(1);
    game.playerTwo.chooseCards([second]);
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [[first]] });
    game.playerOne.chooseTargets([[game.id("p1", "ogn-235-298")]]);
    expect(game.state.prompt).toMatchObject({ type: "finalizePlay", player: "p2" });
    game.playerTwo.play(second);
    game.playerOne.play(first);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(first).buff).toBe(0);
    expect(game.card(game.id("p1", "ogn-235-298")).buff).toBe(1);
  });

  it("a Promising Future played on the opponent's turn inspects in turn order", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-115-298"],
          board: runeBoard(12),
          deck: ["ogn-219-298", "ogn-049-298", "ogn-096-298"],
        },
        p2: { board: runeBoard(12), deck: ["ogn-115-298", "ogn-219-298", "ogn-049-298"] },
      },
      fields,
    );
    const first = game.playerOne.state.deck[0],
      future = game.playerTwo.state.deck[0];
    play(game, "ogn-115-298");
    game.settle({ triggerOrder: "listed" });
    game.playerOne.chooseCards([first]);
    game.playerTwo.chooseCards([future]);
    game.playerTwo.power(runeIds.mind);
    game.playerTwo.play(future);
    game.playerOne.play(first);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.turnPlayer).toBe("p1");
    expect(game.state.prompt).toMatchObject({ type: "inspectDeck", player: "p1" });
    game.playerOne.chooseCards([game.playerOne.state.deck[0]]);
    expect(game.state.prompt).toMatchObject({ type: "inspectDeck", player: "p2" });
    game.act("p2", { type: "chooseCards", cards: [game.state.players.p2.deck[0]] });
    // Origins FAQ: the turn player's card is queued last, even when another
    // player controls Promising Future.
    expect(game.state.prompt).toMatchObject({ type: "finalizePlay", player: "p2" });
    expect(game.state.pendingPlays?.map((play) => play.controller)).toEqual(["p2", "p1"]);
  });
});
