import { describe, expect, it } from "vitest";
import { act, settle } from "../testing/battlefields.ts";
import { startWithBattlefield } from "../testing/first-beginning.ts";
describe("Obelisk of Power", () => {
  it("channels a rune for each player on their first Beginning only", () => {
    let state = startWithBattlefield("ogn-284-298");
    expect(state.players.p1.runeDeck).toHaveLength(9);
    state = settle(act(state, "p1", { type: "endTurn" }));
    expect(state.players.p2.runeDeck).toHaveLength(8);
    state = settle(act(state, "p2", { type: "endTurn" }));
    expect(state.players.p1.runeDeck).toHaveLength(7);
  });
});
