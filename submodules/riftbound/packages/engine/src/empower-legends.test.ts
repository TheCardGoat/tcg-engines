import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "./index.ts";
import type { PlayerFixture } from "./index.ts";
const soul = "ven-151-166",
  matriarch = "ven-153-166",
  formula = "ven-062-166",
  gear = "unl-138-219",
  unit = "ogn-219-298",
  rune = "ogn-042-298";
function setup(legend: string, p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: {
        legend,
        ...p1,
        board: [
          ...Array.from({ length: 6 }, () => ({ cardId: rune })),
          { cardId: formula },
          ...(p1.board ?? []),
        ],
      },
      p2: { legend, ...p2 },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function empowerGear(g: RiftboundTestEngine, target: string) {
  g.playerOne.activate(g.id("p1", formula, "board"), 0, { targets: [[target]] });
  g.settle({ triggerOrder: "listed" });
}
function use(g: RiftboundTestEngine, legend: string, target: string) {
  const id = g.id("p1", legend, "legend");
  const action = {
    type: "activate" as const,
    card: id,
    ability: 0,
    costs: [[id]],
    targets: [[target]],
  };
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
  g.act("p1", action);
  expect(g.card(id)).toMatchObject({ empowered: false, ready: false });
  g.settle({ triggerOrder: "listed" });
}
describe("Empower-observing legends", () => {
  for (const legend of [soul, matriarch]) {
    it(`${legend} observes its controller empowering enemy gear`, () => {
      const g = setup(legend, {}, { board: [{ cardId: gear }] });
      empowerGear(g, g.id("p2", gear, "board"));
      expect(g.card(g.id("p1", legend, "legend")).empowered).toBe(true);
      expect(g.card(g.id("p2", legend, "legend")).empowered).toBeFalsy();
      expect(g.state.chain).toHaveLength(0);
    });
    it(`${legend} observes friendly gear and finishes without a self-trigger loop`, () => {
      const g = setup(legend, { board: [{ cardId: gear }] });
      empowerGear(g, g.id("p1", gear, "board"));
      expect(g.card(g.id("p1", legend, "legend")).empowered).toBe(true);
      expect(g.state.chain).toHaveLength(0);
    });
    it(`${legend} cannot spend an absent Empowered status`, () => {
      const g = setup(legend, { board: [{ cardId: unit, location: "battlefield:0" }] });
      g.playerOne.power(rune);
      const id = g.id("p1", legend, "legend");
      g.playerOne.expectFailure({
        type: "activate",
        card: id,
        ability: 0,
        costs: [[id]],
        targets: [[g.id("p1", unit, "board")]],
      });
    });
  }
  it.each(["p1", "p2"] as const)(
    "Soul's Reflection reduces a %s battlefield unit until end of turn",
    (player) => {
      const g = setup(
        soul,
        { board: [{ cardId: gear }, { cardId: unit, location: "battlefield:0" }] },
        { board: [{ cardId: unit, location: "battlefield:1" }] },
      );
      empowerGear(g, g.id("p1", gear, "board"));
      const id = g.id(player, unit, "board");
      use(g, soul, id);
      expect(g.might(id)).toBe(2);
      g.playerOne.endTurn();
      g.settle({ triggerOrder: "listed" });
      expect(g.might(id)).toBe(4);
    },
  );
  it("Soul's Reflection rejects a base unit without spending its costs", () => {
    const g = setup(soul, { board: [{ cardId: gear }, { cardId: unit }] });
    empowerGear(g, g.id("p1", gear, "board"));
    const id = g.id("p1", soul, "legend"),
      before = g.state;
    g.playerOne.expectFailure({
      type: "activate",
      card: id,
      ability: 0,
      costs: [[id]],
      targets: [[g.id("p1", unit, "board")]],
    });
    expect(g.state).toEqual(before);
  });
  it.each(["p1", "p2"] as const)(
    "Matriarch readies a %s unit after spending any-domain Power",
    (player) => {
      const g = setup(
        matriarch,
        { board: [{ cardId: gear }, { cardId: unit, ready: false }] },
        { board: [{ cardId: unit, ready: false }] },
      );
      empowerGear(g, g.id("p1", gear, "board"));
      const id = g.id(player, unit, "board"),
        legend = g.id("p1", matriarch, "legend");
      g.playerOne.expectFailure({
        type: "activate",
        card: legend,
        ability: 0,
        costs: [[legend]],
        targets: [[id]],
      });
      g.playerOne.power(rune);
      use(g, matriarch, id);
      expect(g.card(id).ready).toBe(true);
      expect(g.playerOne.state.power.calm).toBe(0);
    },
  );
});
