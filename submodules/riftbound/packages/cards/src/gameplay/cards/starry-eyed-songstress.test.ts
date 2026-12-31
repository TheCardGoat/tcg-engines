import { describe, expect, it } from "vitest";

import { applyAction, suggestedActions } from "../../../../engine/src/index.ts";

import {
  song,
  encore,
  unit,
  big,
  runes,
  setup,
  settle,
  id,
  discountAction,
  fund,
} from "../testing/songstress-encore.ts";

describe("Starry-Eyed Songstress", () => {
  it.each([song, "rad-174-167"])(
    "pays the legend and three units once, reducing Energy by two: %s",
    (printing) => {
      const g = setup(
        {
          legend: printing,
          hand: [encore],
          board: Array.from({ length: 3 }, () => ({ cardId: unit })),
        },
        { board: [{ cardId: big }] },
      );
      const paid = g.ids("p1", unit, "board"),
        action = discountAction(g, paid, printing);
      g.energy("p1", 1);
      g.power("p1", runes.mind);
      expect([...suggestedActions(g.state, "p1")]).toContainEqual(expect.objectContaining(action));
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      for (const card of [...paid, g.id("p1", printing, "legend")])
        expect(g.state.cards[card].ready).toBe(false);
      expect(g.state.players.p1.energy).toBe(0);
      expect(g.state.players.p1.power.mind).toBe(0);
      settle(g);
      expect(g.state.cards[g.id("p2", big, "board")].damage).toBe(2);
    },
  );
  it("can decline the additional cost and pay the full spell cost", () => {
    const g = setup(
      { legend: song, hand: [encore], board: Array.from({ length: 3 }, () => ({ cardId: unit })) },
      { board: [{ cardId: big }] },
    );
    fund(g, encore);
    const action = discountAction(g, []);
    g.playerOne.play(action.card, { modes: action.modes, targets: action.targets });
    settle(g);
    expect(g.state.cards[g.id("p1", song, "legend")].ready).toBe(true);
    expect(g.ids("p1", unit, "board").every((card) => g.state.cards[card].ready)).toBe(true);
  });
  it("rejects incorrect, duplicate, enemy, or non-unit payments atomically", () => {
    const g = setup(
      { legend: song, hand: [encore], board: Array.from({ length: 4 }, () => ({ cardId: unit })) },
      { board: [{ cardId: big }] },
    );
    const paid = g.ids("p1", unit, "board"),
      source = g.id("p1", song, "legend");
    g.energy("p1", 1);
    g.power("p1", runes.mind);
    for (const cards of [
      paid.slice(0, 2),
      paid,
      [paid[0], paid[0], paid[1]],
      [paid[0], paid[1], source],
      [paid[0], paid[1], g.id("p2", big, "board")],
    ])
      g.playerOne.expectFailure(discountAction(g, cards));
    expect(g.state.cards[source].ready).toBe(true);
    expect(g.state.players.p1.energy).toBe(1);
  });
  it("floors Energy at zero while retaining all exhaustion costs", () => {
    const retreat = "ogn-104-298",
      g = setup({
        legend: song,
        hand: [retreat],
        board: Array.from({ length: 3 }, () => ({ cardId: unit })),
      });
    const paid = g.ids("p1", unit, "board"),
      key = id(g);
    g.playerOne.play(g.id("p1", retreat, "hand"), {
      targets: [[paid[0]]],
      playDiscounts: [key],
      playDiscountPayments: { [key]: paid },
    });
    settle(g);
    expect(g.state.players.p1.energy).toBe(0);
    expect(g.state.cards[paid[0]].zone).toBe("hand");
    expect(paid.slice(1).every((card) => !g.state.cards[card].ready)).toBe(true);
  });
  it("exhausts the three units simultaneously and finalizes their trigger above the spell", () => {
    const inspiring = "rad-065-167",
      g = setup(
        {
          legend: song,
          hand: [encore],
          board: [{ cardId: inspiring }, { cardId: unit }, { cardId: unit }],
        },
        { board: [{ cardId: big }] },
      );
    const source = g.id("p1", inspiring, "board"),
      paid = [source, ...g.ids("p1", unit, "board")];
    g.energy("p1", 1);
    g.power("p1", runes.mind);
    g.act("p1", discountAction(g, paid));
    settle(g);
    expect(g.state.prompt).toMatchObject({ type: "targets", trigger: { source: { id: source } } });
    g.playerOne.chooseTargets([]);
    settle(g);
    expect(g.state.players.p1.hand).toHaveLength(1);
  });
  it("can use the cost again in the same turn after the legend is readied", () => {
    const royal = "sfd-039-221",
      g = setup(
        {
          legend: song,
          hand: [encore, encore, royal],
          board: Array.from({ length: 6 }, () => ({ cardId: unit })),
        },
        { board: [{ cardId: big }] },
      );
    const paid = g.ids("p1", unit, "board");
    g.energy("p1", 1);
    g.power("p1", runes.mind);
    g.act("p1", discountAction(g, paid.slice(0, 3)));
    settle(g);
    fund(g, royal);
    g.playerOne.play(g.id("p1", royal, "hand"));
    settle(g);
    g.playerOne.chooseTargets([[g.id("p1", song, "legend")]]);
    settle(g);
    g.playerOne.chooseOption(0);
    settle(g);
    g.energy("p1", 1);
    g.power("p1", runes.mind);
    g.act("p1", discountAction(g, paid.slice(3)));
    settle(g);
    expect(g.ids("p1", encore, "trash")).toHaveLength(2);
    expect(paid.every((card) => !g.state.cards[card].ready)).toBe(true);
  });
});
