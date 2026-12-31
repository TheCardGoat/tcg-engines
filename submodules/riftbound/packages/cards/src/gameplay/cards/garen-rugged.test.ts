import { describe, it } from "vitest";
import { expectCombatMightBonuses } from "../testing/keywords.ts";

describe("Garen, Rugged", () => {
  it("gets +2 Might while attacking and while defending", () => {
    expectCombatMightBonuses("ogs-007-024", 2, 2);
  });
});
