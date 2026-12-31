import { describe, expect, it } from "vitest";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
} from "../../../../engine/src/index.ts";
import {
  lock,
  unit,
  big,
  recruit,
  resources,
  settle,
  castLock,
  hold,
} from "../testing/radiance-lockup-mordekaiser-seraphine.ts";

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
      expect(g.state.cards[target].zone).toBe("banished");
      if (enemy) {
        g.playerOne.move([g.id("p1", big)], "battlefield:0");
        settle(g);
        if (g.state.showdown) {
          g.pass();
          g.pass();
          settle(g);
        }
      }
      hold(g);
      expect(g.state.prompt?.type).toBe("targets");
      g.playerOne.expectFailure({ type: "chooseTargets", targets: [], costs: [] });
      const action = { type: "chooseTargets" as const, targets: [], costs: [[source]] };
      expect([...suggestedActions(g.state, "p1")]).toContainEqual(expect.objectContaining(action));
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      expect(g.state.cards[source].zone).toBe("trash");
      expect(g.state.cards[target].zone).toBe("banished");
      settle(g);
      expect(g.state.prompt).toMatchObject({
        type: "finalizePlay",
        pending: { card: target, ignoreCost: "base" },
      });
      g.playerOne.play(target);
      settle(g);
      expect(g.state.cards[target]).toMatchObject({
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
    expect(g.state.cards[target].zone).toBe("removed");
    hold(g);
    g.playerOne.chooseTargets([], { costs: [[source]] });
    settle(g);
    expect(g.state.cards[source].zone).toBe("trash");
    expect(g.state.prompt).toBeUndefined();
    expect(g.state.cards[target].zone).toBe("removed");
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
    settle(g);
    expect(g.state.cards[source].zone).toBe("trash");
    expect(g.state.cards[target].zone).toBe("banished");
    expect(g.state.prompt).toBeUndefined();
  });
});
