import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const pakaa = "ven-033-166",
  unit = "ogn-219-298",
  gear = "ogn-090-298",
  spell = "ogn-095-298",
  poro = "ven-058-166",
  flash = "ogs-011-024",
  rune = "ogn-126-298";
function setup(deck: string[]) {
  return new RiftboundTestEngine(
    {
      p1: {
        deck,
        hand: [flash],
        board: [{ cardId: pakaa }, ...Array.from({ length: 3 }, () => ({ cardId: rune }))],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function move(g: RiftboundTestEngine) {
  g.playerOne.move([g.id("p1", pakaa, "board")], "battlefield:0");
  expect(
    applyAction(JSON.parse(JSON.stringify(g.state)), g.state.priority, { type: "pass" }).ok,
  ).toBe(true);
  g.settle({ showdown: true });
}
describe("Pakaa Protector", () => {
  it.each([unit, poro])("reveals and draws a unit (%s), without gaining Might", (top) => {
    const g = setup([top, spell]),
      id = g.id("p1", top, "deck");
    move(g);
    expect(g.card(id).zone).toBe("hand");
    expect(g.playerOne.state.cardsDrawnThisTurn).toBe(1);
    expect(g.state.events.some((e) => e.type === "revealed" && e.card === id)).toBe(true);
    expect(g.might(g.id("p1", pakaa, "board"))).toBe(4);
  });
  it.each([gear, spell])("trashes a non-unit (%s) and gains temporary Might", (top) => {
    const g = setup([top, unit]),
      id = g.id("p1", top, "deck");
    move(g);
    expect(g.card(id).zone).toBe("trash");
    expect(g.playerOne.state.cardsDrawnThisTurn ?? 0).toBe(0);
    expect(g.state.events.some((e) => e.type === "discarded")).toBe(false);
    expect(g.might(g.id("p1", pakaa, "board"))).toBe(6);
    g.playerOne.endTurn();
    expect(g.might(g.id("p1", pakaa, "board"))).toBe(4);
  });
  it("triggers on a move back to base and stacks the bonus", () => {
    const g = setup([spell, gear, unit]);
    move(g);
    g.playerOne.energy(2);
    g.playerOne.play(g.id("p1", flash, "hand"), { targets: [[g.id("p1", pakaa, "board")]] });
    g.settle({ showdown: true });
    expect(g.card(g.id("p1", gear, "trash")).zone).toBe("trash");
    expect(g.might(g.id("p1", pakaa, "board"))).toBe(8);
  });
  it("does nothing on an empty deck without burning out or granting Might", () => {
    const g = setup([]);
    move(g);
    expect(g.playerTwo.state.points).toBe(0);
    expect(g.state.events.some((e) => e.type === "burnout")).toBe(false);
    expect(g.might(g.id("p1", pakaa, "board"))).toBe(4);
  });
});
