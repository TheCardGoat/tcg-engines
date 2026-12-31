import { describe, it } from "vitest";
import { expectCombatMightBonuses } from "../testing/keywords.ts";

describe("Staunch Survivor", () => {
  it("gets +2 Might while attacking and while defending", () => {
    expectCombatMightBonuses("rad-088-167", 2, 2);
  });
});
