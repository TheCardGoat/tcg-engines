import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, might } from "../../../../engine/src/index.ts";
import { restorer, big, rune, resources, settle } from "../testing/radiance-order-foundations.ts";

describe("Meticulous Restorationist", () => {
  it.each([
    ["rad-115-167", 6, false],
    [big, 7, false],
    [big, 7, true],
  ] as const)(
    "requires printed Energy seven and can decline or replay: %s, %s, %s",
    (played, energy, pay) => {
      const g = new RiftboundTestEngine({
        p1: { hand: [played], trash: [restorer], board: resources() },
      });
      const source = g.id("p1", restorer, "trash");
      g.energy("p1", energy);
      g.playerOne.play(g.id("p1", played, "hand"));
      settle(g);
      if (energy < 7) {
        expect(g.state.prompt).toBeUndefined();
        expect(g.state.cards[source].zone).toBe("trash");
        return;
      }
      if (!pay) {
        g.playerOne.chooseTargets([], { payCost: false });
        settle(g);
        expect(g.state.cards[source].zone).toBe("trash");
        return;
      }
      g.playerOne.chooseTargets([]);
      settle(g);
      expect(g.state.prompt?.type).toBe("finalizePlay");
      const action = { type: "play" as const, card: source };
      g.playerOne.expectFailure(action);
      g.power("p1", rune, 1);
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      settle(g);
      expect(g.state.cards[source]).toMatchObject({
        zone: "board",
        ready: false,
        location: "p1:base",
      });
      expect(might(g.state, g.state.cards[source])).toBe(2);
      expect(g.state.players.p1.energy).toBe(0);
      expect(g.state.players.p1.power.order ?? 0).toBe(0);
    },
  );
  it("does not trigger when the opponent plays an expensive card", () => {
    const g = new RiftboundTestEngine({
      p1: { trash: [restorer] },
      p2: { hand: [big], board: resources() },
    });
    const source = g.id("p1", restorer, "trash");
    g.playerOne.endTurn();
    g.energy("p2", 7);
    g.playerTwo.play(g.id("p2", big, "hand"));
    settle(g);
    expect(g.state.cards[source].zone).toBe("trash");
    expect(g.state.prompt).toBeUndefined();
  });
});
