import { expect, it } from "vite-plus/test";
import { action, hawk } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { staged, green, black, settle, roundTrip } from "./nexus-helpers.ts";

const broker = staged(188);
it("110.7 changes controller without changing owner, counters or attachment history", () => {
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: { hand: [broker], resource: [black, black, black, green, green, green] },
    playerTwo: { clash: [{ card: hawk, ready: false, counters: { streak: 1 } }] },
  });
  const target = g.playerTwo.at(hawk, "clash");
  const id = g.playerOne.play(broker, target).instanceId;
  settle(g);
  g.resolveTriggerTargets();
  settle(g);
  expect(g.state.cards[target.instanceId]).toMatchObject({
    controller: "player-one",
    owner: "player-two",
    ready: true,
    counters: { streak: 1 },
  });
  expect(g.state.cards[id]).toMatchObject({
    controller: "player-two",
    owner: "player-one",
    zone: "clash",
  });
});
it.each([["progenitor"], ["dragon"], ["progenitor", "dragon"]] as const)(
  "208.1 matches the combined affiliations once for %s",
  (...affiliations) => {
    const boost = action({
      id: "match",
      name: "Test both roles",
      colors: [],
      subtype: "basic",
      cost: { total: 0 },
      effects: [
        {
          type: "modifyStats",
          target: {
            type: "card",
            controller: "friendly",
            zones: ["clash"],
            cardTypes: ["clash"],
            affiliations,
          },
          attack: 2,
          duration: "endOfTurn",
        },
      ],
    });
    const defeat = action({
      id: "defeat",
      name: "Test defeat",
      colors: [],
      subtype: "basic",
      cost: { total: 0 },
      effects: [
        {
          type: "defeat",
          target: {
            type: "card",
            controller: "friendly",
            zones: ["clash"],
            cardTypes: ["clash"],
            affiliations,
          },
        },
      ],
    });
    const draw = action({
      id: "check",
      name: "Check defeat",
      colors: [],
      subtype: "basic",
      cost: { total: 0 },
      effects: [
        {
          type: "conditional",
          condition: {
            type: "defeatedCount",
            comparison: { operator: "eq", value: 1 },
            affiliations,
          },
          then: [{ type: "draw", controller: "friendly", amount: 1 }],
        },
      ],
    });
    const g = Spec.fromFixture({
      definitions: [...stagedCardData, boost, defeat, draw],
      playerOne: { hand: [boost, defeat, draw], clash: [broker], deck: [hawk] },
    });
    g.playerOne.playAndResolve(boost);
    expect(g.playerOne.atk(broker)).toBe(5);
    g.playerOne.playAndResolve(defeat);
    settle(g);
    expect(g.playerOne.zone(broker)).toBe("oblivion");
    expect(g.playerOne.health()).toBe(27);
    expect(g.state.defeatedThisTurn).toEqual([["progenitor", "dragon"]]);
    const next = roundTrip(g);
    next.playerOne.playAndResolve(draw);
    expect(next.playerOne.handCount()).toBe(1);
  },
);
