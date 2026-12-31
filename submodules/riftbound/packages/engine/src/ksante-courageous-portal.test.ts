import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, keyword } from "./index.ts";
const ksante = "rad-086-167",
  portal = "rad-087-167",
  unit = "ogn-219-298",
  rune = "ogn-126-298";
const resources = () => Array.from({ length: 12 }, () => ({ cardId: rune }));

describe("K’Sante, Courageous", () => {
  it.each([false, true])("has Shield 2 and can Accelerate: %s", (accelerate) => {
    const g = new RiftboundTestEngine({ p1: { hand: [ksante], board: resources() } });
    g.playerOne.energy(accelerate ? 6 : 5);
    if (accelerate) g.playerOne.power(rune, 1);
    g.playerOne.play(g.id("p1", ksante, "hand"), { accelerate });
    const id = g.id("p1", ksante, "board");
    expect(g.card(id).ready).toBe(accelerate);
    expect(keyword(g.state, g.card(id), "shield")).toBe(2);
  });
  it.each([ksante, "rad-086a-167", "rad-178-167"])(
    "channels a ready rune on hold, before normal channeling: %s",
    (cardId) => {
      const g = new RiftboundTestEngine(
        { p1: { runeDeck: Array(5).fill(rune), board: [{ cardId, location: "battlefield:0" }] } },
        ["ogn-278-298", "ogn-278-298"],
      );
      g.playerOne.endTurn();
      g.playerTwo.endTurn();
      g.settle();
      expect(g.ids("p1", rune, "board")).toHaveLength(3);
      for (const id of g.ids("p1", rune, "board")) expect(g.card(id).ready).toBe(true);
    },
  );
});
describe("Portable Portal", () => {
  it.each(["p1", "p2"] as const)("can pay Body Power to ready a local %s unit", (player) => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          hand: [portal],
          board: [
            ...resources(),
            ...(player === "p1"
              ? [{ cardId: unit, location: "battlefield:0" as const, ready: false }]
              : []),
          ],
        },
        p2: {
          board: [
            ...(player === "p2"
              ? [{ cardId: unit, location: "battlefield:0" as const, ready: false }]
              : []),
            { cardId: unit, location: "battlefield:1" },
          ],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const target = Object.values(g.state.cards).find(
      (c) => c.controller === player && c.cardId === unit && c.location === "battlefield:0",
    )!.id;
    g.playerOne.energy(2);
    g.playerOne.play(g.id("p1", portal, "hand"), { location: "battlefield:0" });
    g.settle();
    const action = { type: "chooseTargets" as const, targets: [[target]] };
    g.playerOne.expectFailure(action);
    const distant = Object.values(g.state.cards).find(
      (c) => c.cardId === unit && c.location === "battlefield:1",
    )!.id;
    g.playerOne.power(rune, 1);
    g.playerOne.expectFailure({ ...action, targets: [[distant]] });
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle();
    expect(g.card(target).ready).toBe(true);
  });
  it("can decline readying and grants only local friendly Ganking", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          hand: [portal],
          board: [...resources(), { cardId: unit, location: "battlefield:0" }, { cardId: unit }],
        },
        p2: { board: [{ cardId: unit, location: "battlefield:1" }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const mover = Object.values(g.state.cards).find(
      (c) => c.controller === "p1" && c.cardId === unit && c.location === "battlefield:0",
    )!.id;
    g.playerOne.energy(2);
    g.playerOne.play(g.id("p1", portal, "hand"), { location: "battlefield:0" });
    g.settle();
    g.playerOne.chooseTargets([], { payCost: false });
    g.settle();
    expect(keyword(g.state, g.card(mover), "ganking")).toBe(1);
    for (const c of Object.values(g.state.cards).filter((c) => c.cardId === unit && c.id !== mover))
      expect(keyword(g.state, c, "ganking")).toBe(0);
    g.playerOne.move([mover], "battlefield:1");
    expect(g.card(mover).location).toBe("battlefield:1");
    expect(keyword(g.state, g.card(mover), "ganking")).toBe(0);
  });
});
