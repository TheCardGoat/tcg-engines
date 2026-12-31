import { describe, expect, it } from "vitest";
import {
  RiftboundTestEngine,
  applyAction,
  might,
  suggestedActions,
} from "../../../../engine/src/index.ts";
import { unit, spell, retreat, resources, settle } from "../testing/radiance-champions.ts";
import { expectDisarm } from "../testing/keywords.ts";

describe("Kai'Sa, Rebel", () => {
  it("reduces a local enemy when attacking", () => {
    expectDisarm("rad-063-167", 1);
  });
  it.each(["rad-063-167", "rad-sp4-005"])(
    "grants Reaction to a normal spell in a showdown for %s",
    (kaisa) => {
      const g = new RiftboundTestEngine(
        {
          p1: { hand: [spell], board: [...resources(), { cardId: kaisa }] },
          p2: { board: [{ cardId: unit, location: "battlefield:0" }] },
        },
        ["ogn-278-298", "ogn-278-298"],
      );
      const id = g.id("p1", kaisa, "board"),
        target = g.id("p2", unit, "board");
      expect(might(g.state, g.state.cards[id])).toBe(5);
      g.energy("p1", 3);
      g.playerOne.move([id], "battlefield:0");
      settle(g);
      g.playerOne.chooseTargets([[target]]);
      if (g.state.priority !== "p1") g.pass();
      const action = { type: "play" as const, card: g.id("p1", spell, "hand") };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      expect([...suggestedActions(g.state, "p1")]).toEqual(
        expect.arrayContaining([expect.objectContaining(action)]),
      );
      g.act("p1", action);
      settle(g);
      expect(might(g.state, g.state.cards[target])).toBe(3);
    },
  );
  it("does not grant the timing at another unit’s showdown", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          hand: [spell, retreat],
          board: [...resources(), { cardId: "rad-063-167" }, { cardId: unit }],
        },
        p2: { board: [{ cardId: unit, location: "battlefield:0" }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const id = g.id("p1", "rad-063-167", "board");
    g.energy("p1", 4);
    g.playerOne.move([g.id("p1", unit, "board")], "battlefield:0");
    settle(g);
    g.playerOne.expectFailure({ type: "play", card: g.id("p1", spell, "hand") });
    // At this other unit’s showdown Kai’Sa is still in base, so her presence grants nothing.
    expect(g.state.cards[id].location).toBe("p1:base");
  });
});
