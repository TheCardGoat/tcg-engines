import { expectDisarm } from "../testing/keywords.ts";
import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, projectGame } from "../../../../engine/src/index.ts";
import { chrono, unit, rune, settle } from "../testing/disarm.ts";

describe("Mysterious Chronomancer", () => {
  it("reduces a local enemy Might while attacking", () => expectDisarm("rad-050-167", 2));
  it.each([0, 1, 2])("recycles %s inspected cards and orders the rest privately", (count) => {
    const g = new RiftboundTestEngine({
      p1: {
        hand: [chrono],
        deck: [unit, "ogn-090-298", unit],
        board: Array.from({ length: 5 }, () => ({ cardId: rune })),
      },
    });
    const top = g.state.players.p1.deck.slice(0, 2);
    g.energy("p1", 5);
    g.playerOne.play(g.id("p1", chrono, "hand"));
    settle(g);
    expect(g.state.prompt).toMatchObject({
      type: "inspectDeck",
      cards: top,
      max: 2,
      optional: true,
    });
    expect(projectGame(g.state, "p1").choiceCards).toHaveLength(2);
    expect(projectGame(g.state, "p2").choiceCards).toBeUndefined();
    const selected = top.slice(0, count),
      order = top.slice(count).reverse();
    const action = { type: "chooseCards" as const, cards: selected, order };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    settle(g);
    expect(g.state.players.p1.deck.slice(0, order.length)).toEqual(order);
    expect(g.state.events.filter((e) => e.type === "recycled")).toHaveLength(count);
    expect(g.state.players.p1.hand).toHaveLength(0);
  });
});
