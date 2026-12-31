import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, keyword } from "./index.ts";
const ntofo = "rad-071-167",
  traveler = "rad-072-167",
  armory = "rad-073-167",
  witness = "rad-074-167",
  unit = "ogn-219-298",
  rune = "ogn-126-298";
const resources = () => Array.from({ length: 8 }, () => ({ cardId: rune }));

describe("Nazuman Ntofo", () => {
  it("equips for one Energy and grants Shield 2 only while attached", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          board: [...resources(), { cardId: ntofo }, { cardId: unit, location: "battlefield:0" }],
        },
        p2: { board: [{ cardId: unit }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const host = g.id("p1", unit, "board"),
      gear = g.id("p1", ntofo, "board");
    expect(keyword(g.state, g.card(host), "shield")).toBe(0);
    g.playerOne.energy(1);
    g.playerOne.activate(gear, 0, { targets: [[host]] });
    g.settle();
    expect(keyword(g.state, g.card(host), "shield")).toBe(2);
    expect(g.might(host)).toBe(4);
    g.playerOne.endTurn();
    g.playerTwo.move([g.id("p2", unit, "board")], "battlefield:0");
    g.settle();
    expect(g.might(host)).toBe(6);
  });
});
describe("Overloaded Traveler", () => {
  it.each([
    ["p1", "battlefield:0", 3],
    ["p1", "battlefield:1", 2],
    ["p2", "battlefield:0", 2],
  ] as const)("checks friendly local Deploy gear: %s %s", (player, location, expected) => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          board: [
            { cardId: traveler, location: "battlefield:0" },
            ...(player === "p1"
              ? [
                  { cardId: armory, location },
                  { cardId: armory, location },
                ]
              : []),
          ],
        },
        p2: { board: player === "p2" ? [{ cardId: armory, location }] : [] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    expect(g.might(g.id("p1", traveler, "board"))).toBe(expected);
  });
});
describe("Pillaged Armory", () => {
  it("buffs a friendly unit anywhere on play and when conquering here", () => {
    const g = new RiftboundTestEngine(
        {
          p1: { hand: [armory], board: [...resources(), { cardId: unit }, { cardId: unit }] },
          p2: { board: [{ cardId: unit }] },
        },
        ["ogn-278-298", "ogn-278-298"],
      ),
      ids = g.ids("p1", unit, "board");
    g.playerOne.energy(1);
    g.playerOne.play(g.id("p1", armory, "hand"), { location: "battlefield:0" });
    g.settle();
    g.playerOne.expectFailure({ type: "chooseTargets", targets: [[g.id("p2", unit, "board")]] });
    const action = { type: "chooseTargets" as const, targets: [[ids[0]]] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle();
    g.playerOne.move([ids[0]], "battlefield:0");
    g.pass();
    g.pass();
    g.settle();
    g.playerOne.chooseTargets([[ids[1]]]);
    g.settle();
    expect(g.card(ids[0]).buff).toBe(1);
    expect(g.card(ids[1]).buff).toBe(1);
    g.playerOne.move([ids[1]], "battlefield:1");
    g.pass();
    g.pass();
    g.settle();
    expect(g.state.prompt).toBeUndefined();
  });
});
describe("Raving Witness", () => {
  it.each([
    ["ogn-049-298", true],
    [unit, false],
    ["ogn-090-298", false],
  ] as const)("draws a revealed Mighty unit, otherwise recycles: %s", (top, drawn) => {
    const g = new RiftboundTestEngine({ p1: { deck: [top, unit], board: [{ cardId: witness }] } }, [
        "ogn-278-298",
        "ogn-278-298",
      ]),
      id = g.playerOne.state.deck[0];
    g.playerOne.move([g.id("p1", witness, "board")], "battlefield:0");
    g.settle();
    expect(g.card(id).zone).toBe(drawn ? "hand" : "deck");
    expect(g.state.events.some((e) => e.type === "revealed" && e.card === id)).toBe(true);
    if (!drawn) expect(g.playerOne.state.deck.at(-1)).toBe(id);
  });
});
