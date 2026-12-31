import { describe, expect, it } from "vitest";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
} from "../../../../engine/src/index.ts";
import {
  unit,
  rune,
  portal,
  retreat,
  resources,
  settle,
  fight,
} from "../testing/evelynn-consuming-jarvan.ts";

describe("Jarvan IV, Martial Paragon", () => {
  it.each(["rad-091-167", "rad-091a-167"])(
    "grants Action to Deploy gear during a showdown: %s",
    (cardId) => {
      const g = new RiftboundTestEngine(
        {
          p1: {
            hand: [portal, "sfd-095-221", "ogn-058-298"],
            board: [...resources(), { cardId: unit }, { cardId }],
          },
        },
        ["ogn-278-298", "ogn-278-298"],
      );
      g.energy("p1", 4);
      g.playerOne.move([g.id("p1", unit, "board")], "battlefield:0");
      settle(g);
      if (g.state.priority !== "p1") g.pass();
      const action = {
        type: "play" as const,
        card: g.id("p1", portal, "hand"),
        location: "battlefield:0" as const,
      };
      g.playerOne.expectFailure({ type: "play", card: g.id("p1", "sfd-095-221", "hand") });
      g.playerOne.play(g.id("p1", "ogn-058-298", "hand"), {
        targets: [[g.id("p1", unit, "board")]],
      });
      if (g.state.priority !== "p1") g.pass();
      g.playerOne.expectFailure(action);
      settle(g);
      if (g.state.priority !== "p1") g.pass();
      expect([...suggestedActions(g.state, "p1")]).toContainEqual(expect.objectContaining(action));
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      settle(g);
      g.playerOne.chooseTargets([], { payCost: false });
      settle(g);
      expect(g.state.cards[action.card].zone).toBe("board");
    },
  );
  it("loses the grant immediately when Jarvan leaves", () => {
    const g = new RiftboundTestEngine({
      p1: {
        hand: [portal, retreat],
        board: [...resources(), { cardId: unit }, { cardId: "rad-091-167" }],
      },
    });
    const id = g.id("p1", "rad-091-167", "board");
    g.energy("p1", 4);
    g.playerOne.move([g.id("p1", unit, "board")], "battlefield:0");
    settle(g);
    if (g.state.priority !== "p1") g.pass();
    g.playerOne.play(g.id("p1", retreat, "hand"), { targets: [[id]] });
    settle(g);
    if (g.state.priority !== "p1") g.pass();
    g.playerOne.expectFailure({
      type: "play",
      card: g.id("p1", portal, "hand"),
      location: "battlefield:0",
    });
  });
  it.each(["local", "distant", "enemy", "nonDeploy"] as const)(
    "requires friendly Deploy gear here on conquest: %s",
    (kind) => {
      const g = new RiftboundTestEngine(
        {
          p1: {
            runeDeck: [rune],
            board: [
              { cardId: "rad-091-167" },
              ...(kind !== "enemy"
                ? [
                    {
                      cardId: kind === "nonDeploy" ? "sfd-095-221" : portal,
                      location:
                        kind === "distant"
                          ? ("battlefield:1" as const)
                          : ("battlefield:0" as const),
                    },
                  ]
                : []),
            ],
          },
          p2: { board: kind === "enemy" ? [{ cardId: portal, location: "battlefield:0" }] : [] },
        },
        ["ogn-278-298", "ogn-278-298"],
      );
      g.playerOne.move([g.id("p1", "rad-091-167", "board")], "battlefield:0");
      settle(g);
      fight(g);
      settle(g);
      const ids = g.ids("p1", rune, "board");
      expect(ids).toHaveLength(kind === "local" ? 1 : 0);
      if (ids[0]) expect(g.state.cards[ids[0]].ready).toBe(false);
    },
  );
});
