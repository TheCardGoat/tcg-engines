import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const rostrum = "rad-046-167",
  unit = "ogn-219-298",
  rune = "ogn-042-298";

describe("Resplendent Rostrum and exhaustion transitions", () => {
  it("triggers while paying its exhaust cost, then draws and channels exhausted", () => {
    const g = new RiftboundTestEngine({
        p1: { board: [{ cardId: rostrum }, { cardId: unit }], runeDeck: [rune] },
      }),
      id = g.id("p1", rostrum, "board"),
      target = g.id("p1", unit, "board"),
      channeled = g.playerOne.state.runeDeck[0];
    const action = { type: "activate" as const, card: id, ability: 0 };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle();
    expect(g.state.prompt?.type).toBe("targets");
    g.playerOne.chooseTargets([[target]]);
    g.settle();
    expect(g.might(target)).toBe(7);
    expect(g.playerOne.state.hand).toHaveLength(1);
    expect(g.card(channeled)).toMatchObject({ zone: "board", ready: false });
    expect(g.state.events.filter((e) => e.type === "exhausted").map((e) => e.card)).toEqual([id]);
    g.playerOne.expectFailure(action);
    g.playerOne.endTurn();
    expect(g.might(target)).toBe(4);
  });
  it("still resolves its activated draw when no friendly unit can receive the trigger", () => {
    const g = new RiftboundTestEngine({ p1: { board: [{ cardId: rostrum }], runeDeck: [rune] } });
    g.playerOne.activate(g.id("p1", rostrum, "board"), 0);
    g.settle();
    expect(g.state.prompt).toBeUndefined();
    expect(g.playerOne.state.hand).toHaveLength(1);
  });
  it("records basic movement and rune exhaustion as separate transitions", () => {
    const g = new RiftboundTestEngine({ p1: { board: [{ cardId: unit }, { cardId: rune }] } }, [
        "ogn-278-298",
        "ogn-278-298",
      ]),
      id = g.id("p1", unit, "board"),
      r = g.id("p1", rune, "board");
    g.playerOne.rune(r, "energy");
    g.playerOne.move([id], "battlefield:0");
    expect(g.state.events.filter((e) => e.type === "exhausted").map((e) => e.card)).toEqual([
      r,
      id,
    ]);
  });
  it("records a unit exhausted as an additional card cost", () => {
    const g = new RiftboundTestEngine({
      p1: { hand: ["rad-029-167"], board: [{ cardId: unit }, { cardId: rune }] },
    });
    const id = g.id("p1", unit, "board");
    g.playerOne.energy(1);
    g.playerOne.play(g.id("p1", "rad-029-167", "hand"), { costs: [[id]] });
    g.settle();
    expect(g.state.events.filter((e) => e.type === "exhausted" && e.card === id)).toHaveLength(1);
  });
});
