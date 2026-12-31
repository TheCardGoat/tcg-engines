import { describe, it } from "vitest";
import { expectCombatMightKeyword } from "../testing/keywords.ts";

describe("Petty Officer", () => {
  it("gets +1 Might only while attacking", () => {
    expectCombatMightKeyword("ogn-215-298", "assault", 1);
  });
});
