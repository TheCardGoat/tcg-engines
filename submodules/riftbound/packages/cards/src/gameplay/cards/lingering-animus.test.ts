import { describe, expect, it } from "vitest";
import { projectGame } from "../../../../engine/src/index.ts";
import { setup, playAnimus, kill } from "../testing/radiance-entry.ts";

describe("Animus", () => {
  it("Animus enters exhausted without a death", () => {
    expect(playAnimus(setup()).ready).toBe(false);
  });
  it.each(["unit", "gear"] as const)("Animus enters ready after a friendly %s death", (kind) => {
    const g = setup();
    kill(g, "p1", kind);
    expect(g.state.players.p1.unitsOrGearDiedThisTurn).toBe(1);
    expect(projectGame(g.state, "p1").players.p1.unitsOrGearDiedThisTurn).toBe(1);
    expect(playAnimus(g).ready).toBe(true);
  });
});
