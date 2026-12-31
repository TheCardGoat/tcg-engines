import { expectEmpoweredKeyword } from "../testing/empowered-keywords.ts";
import { describe, expect, it } from "vitest";
import { might } from "../../../../engine/src/index.ts";
import { keyword } from "../../../../engine/src/queries.ts";
import { fiend, fury, setup, settle } from "../testing/empower.ts";

describe("requires Fury power", () => {
  it("requires Fury power for Shadow Fiend and grants Assault only after empowerment", () => {
    const g = setup(fiend),
      id = g.id("p1", fiend, "board");
    expect(keyword(g.state, g.state.cards[id], "assault")).toBe(0);
    g.energy("p1", 2);
    g.playerOne.expectFailure({ type: "activate", card: id, ability: 0 });
    g.power("p1", fury);
    g.playerOne.activate(id, 0);
    settle(g);
    expect(keyword(g.state, g.state.cards[id], "assault")).toBe(3);
    expect(might(g.state, g.state.cards[id])).toBe(2);
    g.playerOne.move([id], "battlefield:0");
    expect(g.state.cards[id].empowered).toBe(true);
  });
  it("uses empowered assault in play", () =>
    expectEmpoweredKeyword("ven-014-166", 2, ["ogn-007-298"], "assault", 3));
});
