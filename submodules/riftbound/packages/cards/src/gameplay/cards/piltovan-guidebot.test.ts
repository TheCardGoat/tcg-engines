import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, might } from "../../../../engine/src/index.ts";
import { bot, unit, gear, resources, settle } from "../testing/radiance-mind-dynamics.ts";

describe("Piltovan Guidebot", () => {
  it.each([true, false])("optionally changes base Might and preserves its buff: %s", (accept) => {
    const g = new RiftboundTestEngine({
      p1: { hand: [unit, gear], board: [...resources(), { cardId: bot, buff: 1 }] },
    });
    const id = g.id("p1", bot, "board");
    g.energy("p1", 4);
    g.playerOne.play(g.id("p1", unit, "hand"));
    settle(g);
    const action = { type: "chooseTargets" as const, targets: [], payCost: accept };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    settle(g);
    expect(might(g.state, g.state.cards[id])).toBe(accept ? 5 : 4);
    g.energy("p1", 1);
    g.playerOne.play(g.id("p1", gear, "hand"));
    settle(g);
    g.playerOne.chooseTargets([]);
    settle(g);
    expect(might(g.state, g.state.cards[id])).toBe(2);
    g.playerOne.endTurn();
    expect(might(g.state, g.state.cards[id])).toBe(4);
  });
  it("triggers for its own play", () => {
    const g = new RiftboundTestEngine({ p1: { hand: [bot], board: resources() } });
    g.energy("p1", 4);
    g.playerOne.play(g.id("p1", bot, "hand"));
    settle(g);
    g.playerOne.chooseTargets([]);
    settle(g);
    expect(might(g.state, g.state.cards[g.id("p1", bot, "board")])).toBe(4);
  });
});
