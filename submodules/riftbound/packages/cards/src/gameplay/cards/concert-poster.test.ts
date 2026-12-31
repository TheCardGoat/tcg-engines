import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { expectDeploy } from "../testing/keywords.ts";
import {
  poster,
  unit,
  recruit,
  resources,
  settle,
} from "../testing/riven-transpositionist-poster.ts";

describe("Concert Poster", () => {
  it("can only deploy to a battlefield and dies when an opponent holds it", () => {
    expectDeploy(poster, 1);
  });
  it.each([false, true])("offers the Energy payment on play and conquest: %s", (pay) => {
    const g = new RiftboundTestEngine(
      { p1: { hand: [poster], board: [...resources(), { cardId: unit }] } },
      ["ogn-278-298", "ogn-278-298"],
    );
    g.energy("p1", 1);
    g.playerOne.play(g.id("p1", poster, "hand"), { location: "battlefield:0" });
    settle(g);
    for (let i = 0; i < 2; i++) {
      if (pay) {
        g.playerOne.expectFailure({ type: "chooseTargets", targets: [] });
        g.energy("p1", 1);
      }
      g.playerOne.chooseTargets([], { payCost: pay });
      settle(g);
      expect(g.ids("p1", recruit, "board")).toHaveLength(pay ? i + 1 : 0);
      if (i === 0) {
        g.playerOne.move([g.id("p1", unit, "board")], "battlefield:0");
        settle(g);
        for (let j = 0; j < 4 && !g.state.prompt; j++) {
          g.pass();
          settle(g);
        }
      }
    }
    for (const id of g.ids("p1", recruit, "board"))
      expect(g.state.cards[id]).toMatchObject({ location: "p1:base", ready: false });
  });
});
