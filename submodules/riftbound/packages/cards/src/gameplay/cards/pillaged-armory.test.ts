import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
import { armory, unit, resources, settle } from "../testing/radiance-body-support.ts";

describe("Pillaged Armory", () => {
  it("can be deployed to a battlefield but not played to base", () => {
    const g = new RiftboundTestEngine({ p1: { hand: [armory], board: resources() } });
    const card = g.id("p1", armory, "hand");
    g.energy("p1", 1);
    g.playerOne.expectFailure({ type: "play", card, location: "p1:base" });
    g.playerOne.play(card, { location: "battlefield:0" });
    settle(g);
    expect(g.state.cards[card].location).toBe("battlefield:0");
  });
  it("dies when an opponent holds its battlefield", () => {
    const g = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: armory, location: "battlefield:0" }] },
        p2: { board: [{ cardId: unit, location: "battlefield:0" }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const card = g.id("p1", armory, "board");
    g.playerOne.endTurn();
    settle(g);
    expect(g.state.cards[card].zone).toBe("trash");
  });
  it("buffs a friendly unit anywhere on play and when conquering here", () => {
    const g = new RiftboundTestEngine(
        {
          p1: { hand: [armory], board: [...resources(), { cardId: unit }, { cardId: unit }] },
          p2: { board: [{ cardId: unit }] },
        },
        ["ogn-278-298", "ogn-278-298"],
      ),
      ids = g.ids("p1", unit, "board");
    g.energy("p1", 1);
    g.playerOne.play(g.id("p1", armory, "hand"), { location: "battlefield:0" });
    settle(g);
    g.playerOne.expectFailure({ type: "chooseTargets", targets: [[g.id("p2", unit, "board")]] });
    const action = { type: "chooseTargets" as const, targets: [[ids[0]]] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    settle(g);
    g.playerOne.move([ids[0]], "battlefield:0");
    g.pass();
    g.pass();
    settle(g);
    g.playerOne.chooseTargets([[ids[1]]]);
    settle(g);
    expect(g.state.cards[ids[0]].buff).toBe(1);
    expect(g.state.cards[ids[1]].buff).toBe(1);
    g.playerOne.move([ids[1]], "battlefield:1");
    g.pass();
    g.pass();
    settle(g);
    expect(g.state.prompt).toBeUndefined();
  });
});
