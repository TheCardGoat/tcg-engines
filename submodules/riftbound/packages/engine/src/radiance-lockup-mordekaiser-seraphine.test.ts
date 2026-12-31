import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, suggestedActions } from "./index.ts";
const lock = "rad-136-167",
  mord = "rad-137-167",
  sera = "rad-138-167",
  unit = "ogn-219-298",
  big = "ogn-088-298",
  recruit = "ven-t04",
  rune = "ogn-214-298";
const resources = () => Array.from({ length: 16 }, () => ({ cardId: rune }));

function castLock(g: RiftboundTestEngine, target: string) {
  g.playerOne.energy(6);
  g.playerOne.power(rune, 2);
  const source = g.id("p1", lock, "hand");
  g.playerOne.expectFailure({ type: "play", card: source, location: "p1:base" });
  g.playerOne.play(source, { location: "battlefield:0" });
  g.settle({ triggerOrder: "listed" });
  g.playerOne.chooseTargets([[target]]);
  g.settle({ triggerOrder: "listed" });
  return source;
}
function hold(g: RiftboundTestEngine) {
  g.playerOne.endTurn();
  g.settle({ triggerOrder: "listed" });
  g.playerTwo.endTurn();
  g.settle({ triggerOrder: "listed" });
}
describe("Dockside Lock-Up", () => {
  it.each([false, true])(
    "banishes a local unit and replays it after paying the hold sacrifice; enemy=%s",
    (enemy) => {
      const g = new RiftboundTestEngine(
        {
          p1: {
            hand: [lock],
            board: [
              ...resources(),
              { cardId: big, location: enemy ? "p1:base" : "battlefield:0" },
              ...(!enemy ? [{ cardId: unit, location: "battlefield:0" as const }] : []),
            ],
          },
          p2: { board: enemy ? [{ cardId: unit, location: "battlefield:0" }] : [] },
        },
        ["ogn-278-298", "ogn-278-298"],
      );
      const target = g.id(enemy ? "p2" : "p1", unit),
        source = castLock(g, target);
      expect(g.card(target).zone).toBe("banished");
      if (enemy) {
        g.playerOne.move([g.id("p1", big)], "battlefield:0");
        g.settle({ triggerOrder: "listed" });
        if (g.state.showdown) {
          g.pass();
          g.pass();
          g.settle({ triggerOrder: "listed" });
        }
      }
      hold(g);
      expect(g.state.prompt?.type).toBe("targets");
      g.playerOne.expectFailure({ type: "chooseTargets", targets: [], costs: [] });
      const action = { type: "chooseTargets" as const, targets: [], costs: [[source]] };
      expect([...suggestedActions(g.state, "p1")]).toContainEqual(expect.objectContaining(action));
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      expect(g.card(source).zone).toBe("trash");
      expect(g.card(target).zone).toBe("banished");
      g.settle({ triggerOrder: "listed" });
      expect(g.state.prompt).toMatchObject({
        type: "finalizePlay",
        pending: { card: target, ignoreCost: "base" },
      });
      g.playerOne.play(target);
      g.settle({ triggerOrder: "listed" });
      expect(g.card(target)).toMatchObject({
        zone: "board",
        controller: "p1",
        owner: enemy ? "p2" : "p1",
        location: "p1:base",
        ready: false,
      });
    },
  );
  it("cannot replay a banished token, but still pays its mandatory hold cost", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          hand: [lock],
          board: [
            ...resources(),
            { cardId: unit, location: "battlefield:0" },
            { cardId: recruit, location: "battlefield:0" },
          ],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const target = g.id("p1", recruit),
      source = castLock(g, target);
    expect(g.card(target).zone).toBe("removed");
    hold(g);
    g.playerOne.chooseTargets([], { costs: [[source]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(source).zone).toBe("trash");
    expect(g.state.prompt).toBeUndefined();
    expect(g.card(target).zone).toBe("removed");
  });
  it("dies when the opponent holds and does not release its captive", () => {
    const g = new RiftboundTestEngine(
      {
        p1: { hand: [lock], board: resources() },
        p2: {
          board: [
            { cardId: unit, location: "battlefield:0" },
            { cardId: big, location: "battlefield:0" },
          ],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const target = g.id("p2", unit),
      source = castLock(g, target);
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    expect(g.card(source).zone).toBe("trash");
    expect(g.card(target).zone).toBe("banished");
    expect(g.state.prompt).toBeUndefined();
  });
});
describe("Mordekaiser, Dominating", () => {
  it.each([mord, "rad-137a-167"])(
    "discards during finalization and kills a chosen gear: %s",
    (printing) => {
      const g = new RiftboundTestEngine({
        p1: { hand: [printing, unit], board: resources() },
        p2: { board: [{ cardId: "unl-t05" }] },
      });
      g.playerOne.energy(9);
      g.playerOne.power(rune, 2);
      g.playerOne.play(g.id("p1", printing, "hand"));
      g.settle({ triggerOrder: "listed" });
      const payment = g.id("p1", unit, "hand"),
        target = g.id("p2", "unl-t05");
      g.playerOne.expectFailure({ type: "chooseTargets", targets: [[target]], payCost: true });
      const action = {
        type: "chooseTargets" as const,
        targets: [[target]],
        payCost: true,
        costs: [[payment]],
      };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      expect(g.card(payment).zone).toBe("trash");
      expect(g.card(target).zone).toBe("board");
      g.settle({ triggerOrder: "listed" });
      expect(g.card(target).zone).toBe("removed");
    },
  );
  it("discards to kill an enemy unit when attacking", () => {
    const g = new RiftboundTestEngine(
      {
        p1: { hand: [unit], board: [{ cardId: mord }] },
        p2: { board: [{ cardId: big, location: "battlefield:0" }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const source = g.id("p1", mord),
      target = g.id("p2", big),
      payment = g.id("p1", unit, "hand");
    g.playerOne.move([source], "battlefield:0");
    g.settle({ triggerOrder: "listed" });
    g.playerOne.chooseTargets([[target]], { costs: [[payment]], payCost: true });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(target).zone).toBe("trash");
    expect(g.card(payment).zone).toBe("trash");
  });
  it("allows declining without discarding", () => {
    const g = new RiftboundTestEngine({ p1: { hand: [mord, unit], board: resources() } });
    g.playerOne.energy(9);
    g.playerOne.power(rune, 2);
    g.playerOne.play(g.id("p1", mord, "hand"));
    g.settle({ triggerOrder: "listed" });
    g.playerOne.chooseTargets([], { payCost: false });
    g.settle({ triggerOrder: "listed" });
    expect(g.ids("p1", unit, "hand")).toHaveLength(1);
    expect(g.ids("p1", mord, "board")).toHaveLength(1);
  });
});
describe("Seraphine, Not Alone", () => {
  it.each([sera, "rad-138a-167", "rad-sp5-005"])(
    "plays exactly one exhausted Recruit on entry: %s",
    (printing) => {
      const g = new RiftboundTestEngine({ p1: { hand: [printing], board: resources() } });
      g.playerOne.energy(5);
      g.playerOne.power(rune);
      g.playerOne.play(g.id("p1", printing, "hand"));
      g.settle({ triggerOrder: "listed" });
      const token = g.id("p1", recruit, "board");
      expect(g.ids("p1", recruit, "board")).toHaveLength(1);
      expect(g.card(token)).toMatchObject({ ready: false, location: "p1:base" });
      expect(g.might(g.id("p1", printing, "board"))).toBe(2);
    },
  );
  it("counts only other exhausted friendly units dynamically and adds a Recruit when exhausted", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          hand: ["rad-134-167"],
          board: [
            ...resources(),
            { cardId: sera },
            { cardId: unit, ready: false },
            { cardId: unit, ready: false, location: "battlefield:1" },
            { cardId: "unl-t05", ready: false },
          ],
        },
        p2: { board: [{ cardId: unit, ready: false }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const source = g.id("p1", sera);
    expect(g.might(source)).toBe(3);
    g.playerOne.move([source], "battlefield:0");
    g.settle({ triggerOrder: "listed" });
    expect(g.ids("p1", recruit, "board")).toHaveLength(1);
    expect(g.might(source)).toBe(4);
    if (g.state.showdown) {
      g.pass();
      g.pass();
      g.settle({ triggerOrder: "listed" });
    }
    g.playerOne.energy(7);
    g.playerOne.power(rune);
    g.playerOne.play(g.id("p1", "rad-134-167", "hand"));
    g.settle({ triggerOrder: "listed" });
    expect(g.might(source)).toBe(4);
    expect(g.ids("p1", recruit, "board")).toHaveLength(1);
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    expect(g.might(source)).toBe(1);
  });
  it("triggers again after readying and becoming exhausted a second time in one turn", () => {
    const g = new RiftboundTestEngine(
      { p1: { hand: ["rad-134-167"], board: [...resources(), { cardId: sera }] } },
      ["ogn-278-298", "ogn-278-298"],
    );
    const source = g.id("p1", sera);
    g.playerOne.move([source], "battlefield:0");
    g.settle({ triggerOrder: "listed" });
    if (g.state.showdown) {
      g.pass();
      g.pass();
      g.settle({ triggerOrder: "listed" });
    }
    g.playerOne.energy(7);
    g.playerOne.power(rune);
    g.playerOne.play(g.id("p1", "rad-134-167", "hand"));
    g.settle({ triggerOrder: "listed" });
    const action = { type: "move" as const, cards: [source], destination: "p1:base" as const };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle({ triggerOrder: "listed" });
    expect(g.ids("p1", recruit, "board")).toHaveLength(2);
    expect(g.might(source)).toBe(5);
  });
});
