import { describe, expect, it } from "vitest";
import { act, settle } from "../testing/battlefields.ts";
import { startWithBattlefield } from "../testing/first-beginning.ts";
describe("The Arena's Greatest", () => {
  it("gives each player a point on their first Beginning only", () => {
    let state = startWithBattlefield("ogn-290-298");
    expect(state.players.p1.points).toBe(1);
    state = settle(act(state, "p1", { type: "endTurn" }));
    expect(state.players.p2.points).toBe(1);
    state = settle(act(state, "p2", { type: "endTurn" }));
    expect(state.players.p1.points).toBe(1);
  });
});
