import { describe, expect, it } from "vitest";
import { might, applyAction } from "../../../../engine/src/index.ts";

import { disc, formula, setup, settle } from "../testing/vendetta-empower-batch.ts";

describe("Disc spends Empowered", () => {
  it("Disc spends Empowered and exhausts to create its Mech", () => {
    const g = setup({ board: [{ cardId: disc }, { cardId: formula }] }),
      id = g.id("p1", disc, "board");
    g.playerOne.activate(g.id("p1", formula, "board"), 0, { targets: [[id]] });
    settle(g);
    g.energy("p1", 1);
    const action = { type: "activate" as const, card: id, ability: 1, costs: [[id]] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    expect(g.state.cards[id]).toMatchObject({ empowered: false, ready: false });
    settle(g);
    const token = g.id("p1", "token:mech", "board");
    expect(g.state.cards[token]).toMatchObject({ location: "p1:base", ready: false });
    expect(might(g.state, g.state.cards[token])).toBe(3);
  });
});
