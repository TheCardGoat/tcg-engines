import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, might } from "../../../../engine/src/index.ts";
import { ziggs, unit, gear, bomb, resources, settle } from "../testing/mechanical-bandit-ziggs.ts";

describe("Ziggs, Explosive", () => {
  it.each([ziggs, "rad-112a-167"])("pays one Energy and exhausts to play a Bomb: %s", (cardId) => {
    const g = new RiftboundTestEngine({ p1: { board: [...resources(), { cardId }] } });
    const card = g.id("p1", cardId, "board"),
      action = { type: "activate" as const, card, ability: 0 };
    g.playerOne.expectFailure(action);
    g.energy("p1", 1);
    g.act("p1", action);
    settle(g);
    expect(g.state.cards[card].ready).toBe(false);
    g.playerOne.expectFailure({ type: "chooseLocation", location: "p1:base" });
    const choice = { type: "chooseLocation" as const, location: "battlefield:1" as const };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", choice).ok).toBe(true);
    g.act("p1", choice);
    settle(g);
    expect(g.state.cards[g.id("p1", bomb, "board")]).toMatchObject({
      location: "battlefield:1",
      ready: true,
    });
    g.playerOne.expectFailure(action);
  });
  it.each([false, true])(
    "can decline or sacrifice any friendly gear for +2 on defense: %s",
    (pay) => {
      const g = new RiftboundTestEngine(
        {
          p1: { board: [{ cardId: unit }, { cardId: gear }] },
          p2: { board: [{ cardId: ziggs, location: "battlefield:0" }, { cardId: gear }] },
        },
        ["ogn-278-298", "ogn-278-298"],
      );
      const card = g.id("p2", ziggs, "board"),
        payment = g.id("p2", gear, "board");
      g.playerOne.move([g.id("p1", unit, "board")], "battlefield:0");
      settle(g);
      if (pay) {
        g.playerTwo.expectFailure({
          type: "chooseTargets",
          targets: [],
          costs: [[g.id("p1", gear, "board")]],
        });
        g.playerTwo.chooseTargets([], { costs: [[payment]] });
        expect(g.state.cards[payment].zone).toBe("trash");
      } else g.playerTwo.chooseTargets([], { payCost: false });
      settle(g);
      expect(might(g.state, g.state.cards[card])).toBe(pay ? 6 : 4);
      expect(g.state.cards[payment].zone).toBe(pay ? "trash" : "board");
    },
  );
});
