import { describe, expect, it } from "vitest";

import { applyAction, suggestedActions } from "../../../../engine/src/index.ts";

import { anvil, unit, ride, setup, settle, fund, cast } from "../testing/anvil-akali-brash.ts";

describe("Anvil", () => {
  it("Anvil banishes on play and grants an ordinary paid play from banishment", () => {
    const g = setup({ hand: [anvil], deck: [unit, ride, unit] }),
      top = g.id("p1", unit, "deck");
    cast(g, anvil);
    expect(g.state.cards[top]).toMatchObject({
      zone: "banished",
      banishedPlayPermission: { player: "p1" },
    });
    const before = g.state;
    g.playerOne.expectFailure({ type: "play", card: top });
    expect(g.state).toEqual(before);
    fund(g, unit);
    const action = { type: "play" as const, card: top };
    expect([...suggestedActions(g.state, "p1")]).toContainEqual(expect.objectContaining(action));
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    settle(g);
    expect(g.state.cards[top]).toMatchObject({ zone: "board", ready: false });
    expect(g.state.cards[top].playedFrom).toBe("banished");
    expect(g.state.cards[top].banishedPlayPermission).toBeUndefined();
  });
});
