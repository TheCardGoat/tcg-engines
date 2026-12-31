import { describe, expect, it } from "vitest";
import { applyAction } from "../../../../engine/src/index.ts";
import { scorched, unit, rune, setup, settle } from "../testing/radiance-damage.ts";

describe("Scorched Earth", () => {
  it("Scorched Earth splits five damage at one battlefield and resumes from JSON", () => {
    const g = setup();
    g.energy("p1", 4);
    g.power("p1", rune);
    const ids = g.ids("p2", unit, "board");
    const play = {
      type: "play" as const,
      card: g.id("p1", scorched, "hand"),
      targets: [[ids[0], ids[1]]],
    };
    g.act("p1", play);
    settle(g);
    expect(g.state.prompt).toMatchObject({ type: "splitDamage", amount: 5 });
    g.playerOne.expectFailure({ type: "assignSplitDamage", allocations: { [ids[0]]: 5 } });
    const a = { type: "assignSplitDamage" as const, allocations: { [ids[0]]: 3, [ids[1]]: 2 } };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", a).ok).toBe(true);
    g.act("p1", a);
    settle(g);
    expect(g.state.cards[ids[0]].damage).toBe(3);
    expect(g.state.cards[ids[1]].damage).toBe(2);
    expect(g.state.cards[ids[2]].damage).toBe(0);
  });
  it("Scorched Earth rejects mixed battlefields and base units", () => {
    const g = setup();
    g.energy("p1", 4);
    g.power("p1", rune);
    const ids = g.ids("p2", unit, "board");
    for (const targets of [[ids[0], ids[2]], [g.id("p1", unit, "board")]])
      g.playerOne.expectFailure({
        type: "play",
        card: g.id("p1", scorched, "hand"),
        targets: [targets],
      });
  });
});
