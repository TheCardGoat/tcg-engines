import { describe, expect, it } from "vitest";
import { expectDisarm } from "../testing/keywords.ts";
import { RiftboundTestEngine, keyword } from "../../../../engine/src/index.ts";
import {
  evelynn,
  hidden,
  unit,
  rune,
  resources,
  settle,
} from "../testing/radiance-trap-evelynn-lulu.ts";

describe("Evelynn, In Control", () => {
  it("reduces a local enemy's Might when attacking", () => {
    expectDisarm("rad-109-167", 1);
  });
  it.each([evelynn, "rad-109a-167", "rad-sp3-005"])(
    "scores only for a friendly facedown card here: %s",
    (cardId) => {
      for (const origin of ["none", "here", "elsewhere"] as const) {
        const g = new RiftboundTestEngine(
          {
            p1: {
              hand: [hidden],
              board: [
                ...resources(),
                { cardId, location: "battlefield:0" },
                ...(origin === "elsewhere"
                  ? [{ cardId: unit, location: "battlefield:1" as const }]
                  : []),
              ],
            },
          },
          ["ogn-278-298", "ogn-278-298"],
        );
        if (origin !== "none") {
          g.power("p1", rune, 1);
          g.playerOne.hide(
            g.id("p1", hidden, "hand"),
            origin === "here" ? "battlefield:0" : "battlefield:1",
          );
        }
        expect(keyword(g.state, g.state.cards[g.id("p1", cardId, "board")], "disarm")).toBe(1);
        g.playerOne.endTurn();
        g.playerTwo.endTurn();
        settle(g);
        expect(g.state.players.p1.points).toBe(origin === "none" ? 1 : 2);
      }
    },
  );
});
