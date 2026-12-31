import { describe, expect, it } from "vitest";
import { expectCombatMightKeyword } from "../testing/keywords.ts";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { goat, resources, settle } from "../testing/radiance-goatherd-cataclysm-graves.ts";

describe("Stalwart Goatherd", () => {
  it("gets Shield 2 only while defending", () => {
    expectCombatMightKeyword(goat, "shield", 2);
  });
  it.each([false, true])("optionally destroys gear costing at most four: %s", (accept) => {
    const g = new RiftboundTestEngine(
      {
        p1: { hand: [goat], board: resources() },
        p2: {
          board: [
            { cardId: "rad-044-167", location: "battlefield:0" },
            { cardId: "rad-062-167", location: "battlefield:1" },
          ],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const target = g.id("p2", "rad-044-167", "board");
    g.energy("p1", 4);
    g.playerOne.play(g.id("p1", goat, "hand"));
    settle(g);
    g.playerOne.expectFailure({
      type: "chooseTargets",
      targets: [[g.id("p2", "rad-062-167", "board")]],
    });
    g.playerOne.chooseTargets(accept ? [[target]] : [], { payCost: accept });
    settle(g);
    expect(g.state.cards[target].zone).toBe(accept ? "trash" : "board");
  });
});
