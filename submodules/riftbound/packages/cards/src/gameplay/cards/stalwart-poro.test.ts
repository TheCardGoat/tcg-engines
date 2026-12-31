import { describe, it } from "vitest";
import { expectCombatMightKeyword } from "../testing/keywords.ts";

describe("Stalwart Poro", () => {
  it("gets +1 Might only while defending", () => {
    expectCombatMightKeyword("ogn-052-298", "shield", 1);
  });
});
