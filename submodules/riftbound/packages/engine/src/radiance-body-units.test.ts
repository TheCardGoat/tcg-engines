import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, keyword } from "./index.ts";
const squad = "rad-075-167",
  zeebles = "rad-076-167",
  wrath = "rad-077-167",
  tusker = "rad-078-167",
  unit = "ogn-219-298",
  gear = "ogn-090-298",
  rune = "ogn-126-298";
const resources = () => Array.from({ length: 16 }, () => ({ cardId: rune }));

describe("Skystrike Squadron", () => {
  it.each([false, true])("optionally returns gear for a two-Energy reduction: %s", (paid) => {
    const g = new RiftboundTestEngine({
        p1: { hand: [squad], board: [...resources(), { cardId: gear }] },
      }),
      payment = g.id("p1", gear, "board");
    g.playerOne.energy(paid ? 3 : 5);
    const action = {
      type: "play" as const,
      card: g.id("p1", squad, "hand"),
      costs: paid ? [[payment]] : [],
    };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle();
    expect(g.playerOne.state.energy).toBe(0);
    expect(g.card(payment).zone).toBe(paid ? "hand" : "board");
    expect(keyword(g.state, g.card(g.id("p1", squad, "board")), "deflect")).toBe(1);
  });
});
describe("Sneaky Zeebles", () => {
  it("adds universal Power immediately on conquest, but not hold", () => {
    const g = new RiftboundTestEngine({ p1: { board: [{ cardId: zeebles }] } }, [
      "ogn-278-298",
      "ogn-278-298",
    ]);
    g.playerOne.move([g.id("p1", zeebles, "board")], "battlefield:0");
    g.pass();
    g.pass();
    g.settle();
    expect(g.playerOne.state.power.universal).toBe(1);
    expect(g.state.chain).toHaveLength(0);
    g.playerOne.endTurn();
    g.playerTwo.endTurn();
    g.settle();
    expect(g.playerOne.state.power.universal ?? 0).toBe(0);
  });
});
describe("Wrath of the Freljord", () => {
  it("enters ready and has ten Might while defending", () => {
    const g = new RiftboundTestEngine(
      { p1: { hand: [wrath], board: resources() }, p2: { board: [{ cardId: unit }] } },
      ["ogn-278-298", "ogn-278-298"],
    );
    g.playerOne.energy(9);
    g.playerOne.play(g.id("p1", wrath, "hand"));
    const id = g.id("p1", wrath, "board");
    expect(g.card(id).ready).toBe(true);
    expect(g.might(id)).toBe(7);
    g.playerOne.move([id], "battlefield:0");
    g.pass();
    g.pass();
    g.settle();
    g.playerOne.endTurn();
    g.playerTwo.move([g.id("p2", unit, "board")], "battlefield:0");
    g.settle();
    expect(g.might(id)).toBe(10);
  });
});
describe("Armored Tusker", () => {
  it.each([false, true])(
    "optionally deals its current aura-inclusive Shield after moving: %s",
    (accept) => {
      const g = new RiftboundTestEngine(
          {
            p1: {
              board: [{ cardId: tusker }, { cardId: "rad-044-167", location: "battlefield:0" }],
            },
            p2: { board: [{ cardId: "rad-067-167", location: "battlefield:1" }] },
          },
          ["ogn-278-298", "ogn-278-298"],
        ),
        target = g.id("p2", "rad-067-167", "board");
      g.playerOne.move([g.id("p1", tusker, "board")], "battlefield:0");
      g.settle();
      if (!accept) g.playerOne.chooseTargets([], { payCost: false });
      else g.playerOne.chooseTargets([[target]]);
      g.settle();
      expect(g.card(target).damage).toBe(accept ? 5 : 0);
    },
  );
  it("requires damage assignment to its Tank before other defenders", () => {
    const g = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: unit }] },
        p2: {
          board: [
            { cardId: tusker, location: "battlefield:0" },
            { cardId: unit, location: "battlefield:0" },
          ],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const tank = g.id("p2", tusker, "board"),
      other = g.id("p2", unit, "board");
    g.playerOne.move([g.id("p1", unit, "board")], "battlefield:0");
    g.settle();
    expect(g.might(tank)).toBe(7);
    g.pass();
    g.pass();
    g.playerOne.expectFailure({ type: "assignDamage", order: [other, tank] });
    expect(g.attempt("p1", { type: "assignDamage", order: [tank, other] }).ok).toBe(true);
  });
});
