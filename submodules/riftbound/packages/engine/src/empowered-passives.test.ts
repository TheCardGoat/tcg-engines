import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, suggestedActions } from "./index.ts";
import type { PlayerFixture } from "./index.ts";
const amp = "ven-018-166",
  blast = "ven-059-166",
  formula = "ven-062-166",
  poro = "ven-007-166",
  tome = "ven-054-166",
  brittle = "ven-003-166";
const unit = "ogn-219-298",
  big = "ogn-088-298",
  fury = "ogn-007-298",
  mind = "ogn-089-298";
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: {
        ...p1,
        board: [
          ...Array.from({ length: 12 }, () => ({ cardId: fury })),
          ...Array.from({ length: 4 }, () => ({ cardId: mind })),
          ...(p1.board ?? []),
        ],
      },
      p2,
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function empowerGear(g: RiftboundTestEngine, target: string) {
  g.playerOne.activate(g.id("p1", formula, "board"), 0, { targets: [[target]] });
  g.settle({ triggerOrder: "listed" });
}
describe("Rage Amplifier", () => {
  it("falls back to +1 when Barbara disempowers it", () => {
    const barbara = "ven-037-166";
    const g = setup(
        { hand: [barbara], board: [{ cardId: formula }] },
        { board: [{ cardId: amp }, { cardId: unit }] },
      ),
      id = g.id("p2", amp, "board"),
      target = g.id("p2", unit, "board");
    empowerGear(g, id);
    expect(g.might(target)).toBe(6);
    g.playerOne.energy(4);
    g.playerOne.play(g.id("p1", barbara, "hand"));
    g.playerOne.chooseTargets([[id]]);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id)).toMatchObject({ zone: "board", empowered: false });
    expect(g.might(target)).toBe(5);
  });
  it("raises friendly units everywhere from +1 to +2 without helping enemies", () => {
    const g = setup(
        { board: [{ cardId: amp }, { cardId: unit }, { cardId: unit, location: "battlefield:0" }] },
        { board: [{ cardId: unit }] },
      ),
      id = g.id("p1", amp, "board");
    for (const target of g.ids("p1", unit, "board")) expect(g.might(target)).toBe(5);
    g.playerOne.energy(6);
    g.playerOne.power(fury);
    g.playerOne.activate(id, 0);
    g.settle({ triggerOrder: "listed" });
    for (const target of g.ids("p1", unit, "board")) expect(g.might(target)).toBe(6);
    expect(g.might(g.id("p2", unit, "board"))).toBe(4);
    expect(g.playerOne.state.energy).toBe(0);
  });
  it("combines independent unempowered and empowered copies", () => {
    const g = setup({
        board: [{ cardId: amp }, { cardId: amp }, { cardId: formula }, { cardId: unit }],
      }),
      target = g.id("p1", unit, "board");
    expect(g.might(target)).toBe(6);
    empowerGear(g, g.id("p1", amp, "board"));
    expect(g.might(target)).toBe(7);
  });
  it("removes the whole bonus when the empowered gear leaves", () => {
    const g = setup({
        hand: [brittle],
        board: [{ cardId: amp }, { cardId: formula }, { cardId: unit }],
      }),
      id = g.id("p1", amp, "board"),
      target = g.id("p1", unit, "board");
    empowerGear(g, id);
    g.playerOne.energy(2);
    g.playerOne.power(fury);
    g.playerOne.play(g.id("p1", brittle, "hand"), { targets: [[id]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).zone).toBe("trash");
    expect(g.might(target)).toBe(4);
  });
});
describe("Shock Blast", () => {
  it.each(["none", "unit", "gear", "enemy"] as const)(
    "checks controlled empowered objects: %s",
    (kind) => {
      const g = setup(
          { hand: [blast, unit], board: [{ cardId: poro }, { cardId: formula }, { cardId: tome }] },
          { board: [{ cardId: tome }, { cardId: big, location: "battlefield:0" }] },
        ),
        target = g.id("p2", big, "board");
      if (kind === "unit") {
        g.playerOne.activate(g.id("p1", poro, "board"), 0, { costs: [[g.id("p1", unit, "hand")]] });
        g.settle({ triggerOrder: "listed" });
      }
      if (kind === "gear" || kind === "enemy")
        empowerGear(g, g.id(kind === "gear" ? "p1" : "p2", tome, "board"));
      g.playerOne.energy(1);
      g.playerOne.power(mind);
      const action = {
          type: "play" as const,
          card: g.id("p1", blast, "hand"),
          targets: [[target]],
        },
        discounted = kind === "unit" || kind === "gear";
      if (!discounted) {
        g.playerOne.expectFailure(action);
        g.playerOne.energy(2);
      }
      g.act("p1", action);
      g.settle({ triggerOrder: "listed" });
      expect(g.playerOne.state.energy).toBe(0);
      expect(g.card(target).damage).toBe(4);
    },
  );
  it("still requires Mind power and cannot target a base unit", () => {
    const g = setup(
        { hand: [blast], board: [{ cardId: tome }] },
        { board: [{ cardId: big }, { cardId: big, location: "battlefield:0" }] },
      ),
      id = g.id("p1", tome, "board");
    g.playerOne.activate(id, 0);
    g.settle({ triggerOrder: "listed" });
    g.playerOne.energy(1);
    const spell = g.id("p1", blast, "hand"),
      targets = g.ids("p2", big, "board");
    g.playerOne.expectFailure({ type: "play", card: spell, targets: [[targets[1]]] });
    g.playerOne.power(mind);
    g.playerOne.expectFailure({ type: "play", card: spell, targets: [[targets[0]]] });
    expect(g.attempt("p1", { type: "play", card: spell, targets: [[targets[1]]] }).ok).toBe(true);
  });
  it("loses the discount when Tome spends Empowered", () => {
    const g = setup(
        { hand: [blast], board: [{ cardId: tome }, { cardId: formula }] },
        { board: [{ cardId: big, location: "battlefield:0" }] },
      ),
      id = g.id("p1", tome, "board");
    empowerGear(g, id);
    g.playerOne.energy(2);
    g.playerOne.power(mind);
    g.playerOne.activate(id, 1, { costs: [[id]] });
    g.settle({ triggerOrder: "listed" });
    g.playerOne.expectFailure({
      type: "play",
      card: g.id("p1", blast, "hand"),
      targets: [[g.id("p2", big, "board")]],
    });
  });
  it("suggests its discounted play after a JSON round trip", () => {
    const g = setup(
        { hand: [blast], board: [{ cardId: tome }] },
        { board: [{ cardId: big, location: "battlefield:0" }] },
      ),
      id = g.id("p1", tome, "board");
    g.playerOne.activate(id, 0);
    g.settle({ triggerOrder: "listed" });
    g.playerOne.energy(1);
    g.playerOne.power(mind);
    const s = JSON.parse(JSON.stringify(g.state)),
      spell = g.id("p1", blast, "hand"),
      action = Array.from(suggestedActions(s, "p1")).find(
        (a) => a.type === "play" && a.card === spell,
      );
    if (!action) throw new Error("Missing play");
    expect(applyAction(s, "p1", action).ok).toBe(true);
  });
});
