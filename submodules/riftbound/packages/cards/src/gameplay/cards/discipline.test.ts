import { describe, it } from "vitest";
import { expectTemporaryMight } from "../testing/temporary-might.ts";
describe("Discipline", () => {
  it("gives a unit two Might for the turn and draws", () =>
    expectTemporaryMight("ogn-058-298", "ogn-219-298", 6, 1));
});
