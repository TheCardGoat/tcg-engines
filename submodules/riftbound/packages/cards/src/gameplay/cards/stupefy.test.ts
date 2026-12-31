import { describe, it } from "vitest";
import { expectTemporaryMight } from "../testing/temporary-might.ts";
describe("Stupefy", () => {
  it("reduces a unit's Might for the turn and draws", () =>
    expectTemporaryMight("ogn-095-298", "ogn-219-298", 3, 1));
  it("does not reduce a unit below one Might", () =>
    expectTemporaryMight("ogn-095-298", "ogn-271-298", 1, 1));
});
