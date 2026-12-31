import { describe, it } from "vitest";
import { expectTemporaryMight } from "../testing/temporary-might.ts";
describe("Smoke Screen", () => {
  it("reduces a unit's Might for the turn, to a minimum of one", () =>
    expectTemporaryMight("ogn-093-298", "ogn-219-298", 1, 0));
  it("reduces a larger unit by four", () =>
    expectTemporaryMight("ogn-093-298", "ogn-088-298", 4, 0));
});
