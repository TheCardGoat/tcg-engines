import { describe, it } from "vitest";
import { expectCombatMightKeyword, expectTankAssignment } from "../testing/keywords.ts";

describe("Sunlit Guardian", () => {
  it("gains Shield only while defending", () => {
    expectCombatMightKeyword("ogn-054-298", "shield", 1);
  });

  it("must be assigned combat damage before other units", () => {
    expectTankAssignment("ogn-054-298");
  });
});
