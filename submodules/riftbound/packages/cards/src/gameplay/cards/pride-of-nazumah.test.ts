import { describe, expect, it } from "vitest";

import { keyword, might } from "../../../../engine/src/index.ts";

import {
  pride,
  strikes,
  unit,
  big,
  fiora,
  runes,
  setup,
  settle,
  grant,
  fund,
  strike,
} from "../testing/pride-nazumah-ntofo.ts";

describe("Pride of Nazumah", () => {
  it.each([pride, "rad-172-167"])(
    "adds live Assault to printed Assault and follows later Shield changes: %s",
    (printing) => {
      const both = "ogs-007-024",
        g = setup(
          { legend: printing, hand: [strikes], board: [{ cardId: both }] },
          { board: [{ cardId: big }] },
        );
      const friend = g.id("p1", both, "board"),
        enemy = g.id("p2", big, "board");
      grant(g, friend, printing);
      expect(keyword(g.state, g.state.cards[friend], "assault")).toBe(4);
      strike(g, friend, enemy);
      expect(keyword(g.state, g.state.cards[friend], "shield")).toBe(4);
      expect(keyword(g.state, g.state.cards[friend], "assault")).toBe(6);
      expect(g.state.cards[enemy].damage).toBe(4);
      g.playerOne.endTurn();
      settle(g);
      expect(keyword(g.state, g.state.cards[friend], "assault")).toBe(2);
      expect(keyword(g.state, g.state.cards[friend], "shield")).toBe(2);
    },
  );
  it("tracks Shield gained and lost through Equipment", () => {
    const shield = "sfd-064-221",
      offer = "rad-101-167",
      g = setup({ legend: pride, hand: [offer], board: [{ cardId: unit }, { cardId: shield }] });
    const friend = g.id("p1", unit, "board"),
      gear = g.id("p1", shield, "board");
    grant(g, friend);
    expect(keyword(g.state, g.state.cards[friend], "assault")).toBe(0);
    g.power("p1", runes.mind);
    g.playerOne.activate(gear, 0, { targets: [[friend]] });
    settle(g);
    expect(keyword(g.state, g.state.cards[friend], "assault")).toBe(2);
    fund(g, offer);
    g.playerOne.play(g.id("p1", offer, "hand"), { targets: [[gear]] });
    settle(g);
    expect(keyword(g.state, g.state.cards[friend], "assault")).toBe(0);
  });
  it.each([false, true])(
    "evaluates Fiora's conditional Shield in combat without circular self-grants; buff=%s",
    (buff) => {
      const g = setup(
        { legend: pride, board: [{ cardId: fiora, buff: buff ? 1 : 0 }] },
        { board: [{ cardId: big, location: "battlefield:0" }] },
      );
      const friend = g.id("p1", fiora, "board");
      grant(g, friend);
      g.playerOne.move([friend], "battlefield:0");
      settle(g);
      expect(keyword(g.state, g.state.cards[friend], "shield")).toBe(buff ? 1 : 0);
      expect(keyword(g.state, g.state.cards[friend], "assault")).toBe(buff ? 1 : 0);
      expect(might(g.state, g.state.cards[friend])).toBe(buff ? 6 : 4);
    },
  );
  it("lets an external Shield grant make attacking Fiora Mighty before its own Shield applies", () => {
    const g = setup(
      { legend: pride, hand: [strikes], board: [{ cardId: fiora }] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const friend = g.id("p1", fiora, "board"),
      enemy = g.id("p2", big, "board");
    grant(g, friend);
    strike(g, friend, enemy);
    expect(keyword(g.state, g.state.cards[friend], "assault")).toBe(2);
    g.playerOne.move([friend], "battlefield:0");
    settle(g);
    expect(keyword(g.state, g.state.cards[friend], "shield")).toBe(3);
    expect(keyword(g.state, g.state.cards[friend], "assault")).toBe(3);
    expect(might(g.state, g.state.cards[friend])).toBe(7);
  });
  it("recomputes conditional Shield before Ntofo damage when Shield is gained during combat", () => {
    const g = setup(
      { legend: pride, hand: [strikes], board: [{ cardId: fiora }] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const friend = g.id("p1", fiora, "board"),
      enemy = g.id("p2", big, "board");
    grant(g, friend);
    g.playerOne.move([friend], "battlefield:0");
    settle(g);
    expect(keyword(g.state, g.state.cards[friend], "shield")).toBe(0);
    strike(g, friend, enemy);
    expect(keyword(g.state, g.state.cards[friend], "shield")).toBe(3);
    expect(might(g.state, g.state.cards[friend])).toBe(7);
    expect(g.state.cards[enemy].damage).toBe(3);
  });
  it("does not keep the granted ability after returning and replaying a unit", () => {
    const friendCard = "ogn-052-298",
      retreat = "ogn-104-298",
      g = setup({ legend: pride, hand: [retreat], board: [{ cardId: friendCard }] });
    const friend = g.id("p1", friendCard, "board");
    grant(g, friend);
    fund(g, retreat);
    g.playerOne.play(g.id("p1", retreat, "hand"), { targets: [[friend]] });
    settle(g);
    fund(g, friendCard);
    g.playerOne.play(friend);
    settle(g);
    expect(keyword(g.state, g.state.cards[friend], "shield")).toBe(1);
    expect(keyword(g.state, g.state.cards[friend], "assault")).toBe(0);
  });
});
