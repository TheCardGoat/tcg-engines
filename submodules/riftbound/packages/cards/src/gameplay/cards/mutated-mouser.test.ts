import { describe, it } from "vitest";
import { expectCombatMightKeyword, expectTankAssignment } from "../testing/keywords.ts";

describe("Mutated Mouser", () => {
  it("gets +2 Might while defending", () => {
    expectCombatMightKeyword("unl-036-219", "shield", 2);
  });
  it("must be assigned combat damage before non-Tank allies", () => {
    expectTankAssignment("unl-036-219");
  });
});
