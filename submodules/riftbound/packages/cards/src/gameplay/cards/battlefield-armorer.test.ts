import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
import {
  armorer,
  portal,
  offer,
  resources,
  settle,
} from "../testing/radiance-captain-armorer-illuminators.ts";

describe("Battlefield Armorer", () => {
  it.each(["pay", "decline", "base", "enemy", "borrowed"] as const)(
    "returns only the friendly gear that died at a battlefield, to its owner: %s",
    (kind) => {
      const friendly = kind !== "enemy",
        field = kind !== "base",
        gear = field ? portal : "sfd-095-221",
        g = new RiftboundTestEngine(
          {
            p1: {
              hand: [offer],
              board: [
                ...resources(),
                { cardId: armorer },
                ...(friendly
                  ? [
                      {
                        cardId: gear,
                        location: field ? ("battlefield:0" as const) : ("p1:base" as const),
                        owner: kind === "borrowed" ? ("p2" as const) : ("p1" as const),
                      },
                    ]
                  : []),
              ],
            },
            p2: { board: !friendly ? [{ cardId: gear, location: "battlefield:0" }] : [] },
          },
          ["ogn-278-298", "ogn-278-298"],
        ),
        target = g.id(friendly ? "p1" : "p2", gear, "board");
      g.energy("p1", 2);
      g.playerOne.play(g.id("p1", offer, "hand"), { targets: [[target]] });
      settle(g);
      if (friendly && field) {
        expect(g.state.prompt?.type).toBe("targets");
        const pay = kind !== "decline";
        if (pay) {
          g.playerOne.expectFailure({ type: "chooseTargets", targets: [] });
          g.energy("p1", 1);
        }
        const action = { type: "chooseTargets" as const, targets: [], payCost: pay };
        expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
        g.act("p1", action);
        settle(g);
        expect(g.state.cards[target].zone).toBe(pay ? "hand" : "trash");
        if (pay) expect(g.state.players[kind === "borrowed" ? "p2" : "p1"].hand).toContain(target);
      } else {
        expect(g.state.prompt).toBeUndefined();
        expect(g.state.cards[target].zone).toBe("trash");
      }
    },
  );
});
