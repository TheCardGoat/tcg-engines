import { describe, expect, it } from "vitest";

import {
  sanctum,
  unit,
  recruit,
  vengeance,
  offer,
  setup,
  cast,
  end,
  finishCombat,
} from "../testing/radiance-academy-market-sanctum.ts";

describe("Black Rose Sanctum", () => {
  it("triggers only for the first local non-token unit death each turn and resets for either turn", () => {
    const g = setup(
      {
        hand: [vengeance, vengeance],
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
        ],
      },
      { hand: [vengeance] },
      [sanctum, "ogn-278-298"],
    );
    const cards = g.ids("p1", unit, "board");
    for (const card of cards.slice(0, 2)) cast(g, vengeance, [[card]]);
    expect(g.ids("p1", recruit, "board")).toHaveLength(1);
    end(g);
    cast(g, vengeance, [[cards[2]]], "p2");
    expect(g.ids("p1", recruit, "board")).toHaveLength(2);
    for (const card of g.ids("p1", recruit, "board"))
      expect(g.state.cards[card]).toMatchObject({ location: "p1:base", ready: false });
  });
  it("grants only one Recruit for simultaneous deaths of several friendly units", () => {
    const g = setup(
      {
        hand: ["unl-180-219"],
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
        ],
      },
      {},
      [sanctum, "ogn-278-298"],
    );
    cast(g, "unl-180-219");
    expect(g.ids("p1", unit, "trash")).toHaveLength(2);
    expect(g.ids("p1", recruit, "board")).toHaveLength(1);
  });
  it("keeps both players' simultaneous combat deaths independent of battlefield control", () => {
    const g = setup(
      { board: [{ cardId: unit }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
      [sanctum, "ogn-278-298"],
    );
    g.playerOne.move([g.id("p1", unit, "board")], "battlefield:0");
    finishCombat(g);
    for (const player of ["p1", "p2"] as const) {
      expect(g.ids(player, recruit, "board")).toHaveLength(1);
      expect(g.ids(player, unit, "trash")).toHaveLength(1);
    }
  });
  it("does not count token, gear, base, or distant deaths before the first qualifying death", () => {
    const g = setup(
      {
        hand: [vengeance, vengeance, vengeance, vengeance, offer],
        board: [
          { cardId: recruit, location: "battlefield:0" },
          { cardId: "rad-150-167", location: "battlefield:0" },
          { cardId: unit },
          { cardId: unit, location: "battlefield:1" },
          { cardId: unit, location: "battlefield:0" },
        ],
      },
      {},
      [sanctum, "ogn-278-298"],
    );
    cast(g, vengeance, [[g.id("p1", recruit, "board")]]);
    cast(g, offer, [[g.id("p1", "rad-150-167", "board")]]);
    for (const card of g
      .ids("p1", unit, "board")
      .filter((id) => g.state.cards[id].location !== "battlefield:0"))
      cast(g, vengeance, [[card]]);
    expect(g.ids("p1", recruit, "board")).toHaveLength(0);
    cast(g, vengeance, [[g.id("p1", unit, "board")]]);
    expect(g.ids("p1", recruit, "board")).toHaveLength(1);
  });
  it("uses the dying unit's controller rather than its owner", () => {
    const g = setup(
      { hand: [vengeance], board: [{ cardId: unit, owner: "p2", location: "battlefield:0" }] },
      {},
      [sanctum, "ogn-278-298"],
    );
    const card = g.id("p1", unit, "board");
    cast(g, vengeance, [[card]]);
    expect(g.ids("p1", recruit, "board")).toHaveLength(1);
    expect(g.ids("p2", recruit, "board")).toHaveLength(0);
    expect(g.state.players.p2.trash).toContain(card);
  });
  it("keeps the first-death histories separate for different battlefield instances", () => {
    const g = setup(
      {
        hand: ["unl-180-219"],
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:1" },
        ],
      },
      {},
      [sanctum, sanctum],
    );
    cast(g, "unl-180-219");
    expect(g.ids("p1", recruit, "board")).toHaveLength(2);
  });
  it("does not count a replaced death or consume the later actual death", () => {
    const g = setup(
      {
        hand: [vengeance, vengeance],
        board: [
          { cardId: "ogn-077-298" },
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
        ],
      },
      {},
      [sanctum, "ogn-278-298"],
    );
    const [first, second] = g.ids("p1", unit, "board");
    cast(g, vengeance, [[first]]);
    expect(g.state.cards[first]).toMatchObject({ zone: "board", location: "p1:base" });
    expect(g.ids("p1", recruit, "board")).toHaveLength(0);
    cast(g, vengeance, [[second]]);
    expect(g.ids("p1", recruit, "board")).toHaveLength(1);
  });
});
