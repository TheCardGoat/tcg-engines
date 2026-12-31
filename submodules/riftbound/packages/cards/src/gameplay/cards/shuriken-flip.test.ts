import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const flip = "ven-140-166",
  unit = "ogn-219-298",
  enemy = "ogn-088-298",
  fury = "ogn-007-298",
  order = "ogn-214-298";
function setup() {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [flip],
        board: [
          { cardId: unit },
          ...Array.from({ length: 8 }, () => ({ cardId: fury })),
          { cardId: order },
        ],
      },
      p2: { board: [{ cardId: enemy, location: "battlefield:1" }, { cardId: unit }] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

describe("Shuriken Flip", () => {
  it.each([false, true])("moves a friendly unit with optional damage selected: %s", (damage) => {
    const g = setup(),
      id = g.id("p1", unit, "board"),
      foe = g.id("p2", enemy, "board");
    g.playerOne.energy(1);
    g.playerOne.power(fury);
    const action = {
      type: "play" as const,
      card: g.id("p1", flip, "hand"),
      targets: [damage ? [foe] : [], [id]],
      destinations: ["battlefield:0" as const],
    };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    // Resolve the spell before closing the ensuing showdown, which clears damage.
    for (let i = 0; i < 20 && g.state.chain.length; i++) g.pass();
    expect(g.card(id).location).toBe("battlefield:0");
    expect(g.card(foe).damage).toBe(damage ? 2 : 0);
  });
  it("uses three Energy and universal Power for Flow, then banishes itself", () => {
    const g = setup(),
      id = g.id("p1", unit, "board"),
      spell = g.id("p1", flip, "hand");
    g.playerOne.energy(1);
    g.playerOne.power(fury);
    g.playerOne.play(spell, { targets: [[], [id]], destinations: ["battlefield:0"] });
    g.settle({ showdown: true });
    g.playerOne.energy(2);
    g.playerOne.power(order);
    const action = {
      type: "play" as const,
      card: spell,
      targets: [[], [id]],
      destinations: ["p1:base" as const],
    };
    g.playerOne.expectFailure(action);
    g.playerOne.energy(1);
    g.act("p1", action);
    g.settle({ showdown: true });
    expect(g.card(id).location).toBe("p1:base");
    expect(g.card(spell).zone).toBe("banished");
    expect(g.playerOne.state.energy).toBe(0);
  });
  it("rejects enemy-base damage, friendly damage, and missing or enemy movement targets", () => {
    const g = setup();
    g.playerOne.energy(1);
    g.playerOne.power(fury);
    const friend = g.id("p1", unit, "board"),
      foe = g.id("p2", enemy, "board");
    for (const targets of [
      [[g.id("p2", unit, "board")], [friend]],
      [[friend], [friend]],
      [[], []],
      [[], [foe]],
    ]) {
      const before = g.state;
      g.playerOne.expectFailure({
        type: "play",
        card: g.id("p1", flip, "hand"),
        targets,
        destinations: ["battlefield:0"],
      });
      expect(g.state).toEqual(before);
    }
  });
});
