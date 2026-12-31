import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const dragon = "rad-060-167",
  unit = "ogn-219-298",
  one = "rad-058-167",
  two = "ogn-229-298",
  rune = "ogn-089-298",
  retreat = "ogn-104-298";
const resources = () => Array.from({ length: 12 }, () => ({ cardId: rune }));

describe("The Empyrean", () => {
  it("does not predict or draw when Show Off is declined", () => {
    const g = new RiftboundTestEngine({ p1: { hand: [dragon, two], board: resources() } });
    g.playerOne.energy(8);
    g.playerOne.play(g.id("p1", dragon, "hand"));
    g.settle();
    expect(g.playerOne.state.hand).toHaveLength(1);
    expect(g.state.prompt).toBeUndefined();
  });
  it.each([
    [unit, 0],
    [one, 1],
    [two, 2],
  ] as const)("predicts printed Power of %s (%s), then draws two", (shown, power) => {
    const g = new RiftboundTestEngine({ p1: { hand: [dragon, shown], board: resources() } }),
      top = g.playerOne.state.deck.slice(0, 2);
    g.playerOne.energy(8);
    const action = {
      type: "play" as const,
      card: g.id("p1", dragon, "hand"),
      showOff: [[g.id("p1", shown, "hand")]],
    };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle();
    if (power === 1) {
      expect(g.state.prompt).toMatchObject({ type: "cards", reason: "predict", options: [top[0]] });
      g.playerOne.chooseCards([]);
    }
    if (power === 2) {
      expect(g.state.prompt).toMatchObject({ type: "inspectDeck", cards: top });
      g.playerOne.chooseCards([], { order: [top[1], top[0]] });
    }
    g.settle();
    expect(g.playerOne.state.hand).toHaveLength(3);
    expect(g.playerOne.state.hand.slice(-2)).toEqual(power === 2 ? [top[1], top[0]] : top);
  });
  it.each(["shown", "source"] as const)(
    "retains shown Power when the %s unit returns in response",
    (returned) => {
      const g = new RiftboundTestEngine({
        p1: { hand: [dragon, retreat], board: [...resources(), { cardId: one }] },
      });
      const shown = g.id("p1", one, "board");
      g.energy("p1", 8);
      g.playerOne.play(g.id("p1", dragon, "hand"), { showOff: [[shown]] });
      if (g.state.priority !== "p1") g.pass();
      g.playerOne.energy(1);
      g.playerOne.play(g.id("p1", retreat, "hand"), {
        targets: [[returned === "shown" ? shown : g.id("p1", dragon, "board")]],
      });
      g.settle();
      expect(g.state.prompt).toMatchObject({ type: "cards", reason: "predict" });
      const count = g.playerOne.state.hand.length;
      const action = { type: "chooseCards" as const, cards: [] };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      g.settle();
      expect(g.playerOne.state.hand).toHaveLength(count + 2);
    },
  );
});
