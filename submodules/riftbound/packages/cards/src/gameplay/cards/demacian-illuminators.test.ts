import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import {
  illuminators,
  big,
  body,
  recruit,
  resources,
  settle,
} from "../testing/radiance-captain-armorer-illuminators.ts";

describe("Demacian Illuminators", () => {
  it.each([false, true])(
    "observes one simultaneous friendly death batch only if it survives: %s",
    (survives) => {
      const g = new RiftboundTestEngine(
          {
            p1: {
              hand: ["rad-079-167"],
              board: [
                ...resources(),
                ...Array.from({ length: 8 }, () => ({ cardId: body })),
                { cardId: illuminators, buff: survives ? 1 : 0 },
                { cardId: big },
                { cardId: recruit },
                { cardId: recruit },
              ],
            },
          },
          ["ogn-278-298", "ogn-278-298"],
        ),
        target = g.id("p1", big, "board");
      g.energy("p1", 5);
      g.power("p1", body, 2);
      g.playerOne.play(g.id("p1", "rad-079-167", "hand"));
      settle(g);
      if (survives) {
        expect(g.state.prompt?.type).toBe("targets");
        g.playerOne.chooseTargets([[target]]);
        settle(g);
        expect(g.state.cards[target].buff).toBe(1);
      } else expect(g.state.cards[target].buff).toBe(0);
      expect(g.state.prompt).toBeUndefined();
    },
  );
  it("does not trigger for an enemy unit's death", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          hand: ["rad-079-167"],
          board: [
            ...resources(),
            ...Array.from({ length: 8 }, () => ({ cardId: body })),
            { cardId: illuminators, buff: 1 },
          ],
        },
        p2: { board: [{ cardId: recruit }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    g.energy("p1", 5);
    g.power("p1", body, 2);
    g.playerOne.play(g.id("p1", "rad-079-167", "hand"));
    settle(g);
    expect(g.state.prompt).toBeUndefined();
  });
});
