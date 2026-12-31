import { describe, it } from "vitest";
import { expectCombatMightKeyword } from "../testing/keywords.ts";

describe("Daring Poro", () => {
  it("gets +1 Might only while attacking", () => {
    expectCombatMightKeyword("ogn-210-298", "assault", 1);
  });
});
