import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, keyword, suggestedActions } from "./index.ts";
const decree = "ven-131-166",
  legend = "ven-147-166",
  rune = "ogn-214-298",
  unit = "ogn-219-298",
  chaos = "ogs-018-024",
  gear = "ogn-181-298",
  chaosRune = "ogn-166-298";
function setup() {
  return new RiftboundTestEngine(
    {
      p1: {
        legend,
        hand: [decree],
        board: [
          { cardId: unit },
          { cardId: chaos },
          { cardId: gear },
          ...Array.from({ length: 6 }, () => ({ cardId: rune })),
        ],
      },
      p2: { board: [{ cardId: unit }, { cardId: chaos }, { cardId: gear }, { cardId: chaosRune }] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function fund(g: RiftboundTestEngine) {
  g.playerOne.energy(2);
  g.playerOne.power(rune);
}
describe("Vendetta Order effects", () => {
  it.each([chaos, gear])("kills an enemy Chaos card %s including multidomain units", (card) => {
    const g = setup(),
      id = g.id("p2", card, "board");
    fund(g);
    const action = { type: "play" as const, card: g.id("p1", decree, "hand"), targets: [[id]] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).zone).toBe("trash");
  });
  it("rejects non-Chaos units, friendly Chaos cards, and Chaos runes", () => {
    const g = setup();
    fund(g);
    for (const id of [
      g.id("p2", unit, "board"),
      g.id("p1", chaos, "board"),
      g.id("p1", gear, "board"),
      g.id("p2", chaosRune, "board"),
    ])
      g.playerOne.expectFailure({
        type: "play",
        card: g.id("p1", decree, "hand"),
        targets: [[id]],
      });
    const choices = Array.from(suggestedActions(g.state, "p1")).filter(
      (a) => a.type === "play" && a.card === g.id("p1", decree, "hand"),
    );
    expect(choices.length).toBeGreaterThan(0);
    for (const action of choices)
      if (action.type === "play")
        expect([g.id("p2", chaos, "board"), g.id("p2", gear, "board")]).toContain(
          action.targets?.[0]?.[0],
        );
  });
  it("grants Tank to a friendly unit until end of turn and exhausts the legend", () => {
    const g = setup(),
      id = g.id("p1", unit, "board"),
      source = g.id("p1", legend, "legend");
    const action = { type: "activate" as const, card: source, ability: 0, targets: [[id]] };
    g.act("p1", action);
    expect(g.card(source).ready).toBe(false);
    g.settle({ triggerOrder: "listed" });
    expect(keyword(g.state, g.card(id), "tank")).toBe(1);
    g.playerOne.expectFailure(action);
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    expect(keyword(g.state, g.card(id), "tank")).toBe(0);
  });
  it("activates in a showdown and requires the new Tank to take damage first", () => {
    const g = new RiftboundTestEngine(
      {
        p1: { legend, board: [{ cardId: unit }, { cardId: "ogn-044-298" }] },
        p2: { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
      },
      ["ogn-278-298", "ogn-297-298"],
    );
    const tank = g.id("p1", "ogn-044-298", "board"),
      ally = g.id("p1", unit, "board"),
      defender = g.id("p2", "ogn-088-298", "board");
    g.playerOne.move([tank, ally], "battlefield:0");
    g.playerOne.activate(g.id("p1", legend, "legend"), 0, { targets: [[tank]] });
    g.settle({ triggerOrder: "listed" });
    for (let i = 0; i < 20 && !g.state.prompt; i++) g.pass();
    expect(g.state.prompt).toMatchObject({ type: "damage", player: "p1" });
    g.playerOne.assignDamage([defender]);
    g.playerTwo.expectFailure({ type: "assignDamage", order: [ally, tank] });
    g.playerTwo.assignDamage([tank, ally]);
    expect(g.card(tank).zone).toBe("trash");
  });
  it("rejects enemy units and friendly gear for Eye of Twilight", () => {
    const g = setup();
    for (const id of [g.id("p2", unit, "board"), g.id("p1", gear, "board")])
      g.playerOne.expectFailure({
        type: "activate",
        card: g.id("p1", legend, "legend"),
        ability: 0,
        targets: [[id]],
      });
  });
});
