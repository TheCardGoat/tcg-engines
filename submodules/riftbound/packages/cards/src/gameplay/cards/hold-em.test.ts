import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const spell = "rad-070-167",
  unit = "ogn-219-298",
  gear = "rad-052-167",
  rune = "ogn-126-298";
const resources = () => Array.from({ length: 16 }, () => ({ cardId: rune }));
function setup() {
  return new RiftboundTestEngine(
    {
      p1: { hand: [spell, gear, unit], board: [...resources(), { cardId: unit }] },
      p2: { board: [{ cardId: unit }] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

describe("Hold ’Em", () => {
  it("costs three without a qualifying play and expires its Might bonus", () => {
    const g = setup(),
      target = g.id("p2", unit, "board"),
      action = { type: "play" as const, card: g.id("p1", spell, "hand"), targets: [[target]] };
    g.playerOne.energy(1);
    g.playerOne.expectFailure(action);
    g.playerOne.energy(2);
    g.act("p1", action);
    g.settle();
    expect(g.might(target)).toBe(7);
    g.playerOne.endTurn();
    expect(g.might(target)).toBe(4);
  });
  it("costs one after a gear play to a battlefield and resets next turn", () => {
    const g = setup();
    g.playerOne.energy(1);
    g.playerOne.play(g.id("p1", gear, "hand"), { location: "battlefield:0" });
    g.settle();
    g.playerOne.energy(1);
    const action = {
      type: "play" as const,
      card: g.id("p1", spell, "hand"),
      targets: [[g.id("p1", unit, "board")]],
    };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.playerOne.endTurn();
    g.settle();
    g.playerTwo.endTurn();
    g.settle();
    g.playerOne.energy(1);
    g.playerOne.expectFailure(action);
  });
  it("does not count a base play or movement to a battlefield", () => {
    const g = setup();
    const mover = g.id("p1", unit, "board");
    g.playerOne.energy(4);
    g.playerOne.play(g.id("p1", unit, "hand"));
    g.settle();
    g.playerOne.move([mover], "battlefield:0");
    g.pass();
    g.pass();
    g.settle();
    g.playerOne.energy(1);
    g.playerOne.expectFailure({
      type: "play",
      card: g.id("p1", spell, "hand"),
      targets: [[g.id("p2", unit, "board")]],
    });
  });
  it("counts a unit token played to a battlefield", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          hand: [spell],
          board: [
            ...resources(),
            { cardId: unit, location: "battlefield:0" },
            { cardId: "rad-022-167" },
            { cardId: "ogn-090-298" },
          ],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    g.playerOne.activate(g.id("p1", "rad-022-167", "board"), 1, {
      costs: [[g.id("p1", "ogn-090-298", "board")]],
    });
    g.settle();
    g.playerOne.chooseLocation("battlefield:0");
    g.settle();
    g.playerOne.energy(1);
    g.playerOne.play(g.id("p1", spell, "hand"), { targets: [[g.id("p1", unit, "board")]] });
    g.settle();
    expect(g.might(g.id("p1", unit, "board"))).toBe(7);
  });
});
