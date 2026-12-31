import { describe, it } from "vitest";
import { expectBattlefieldDamage } from "../testing/battlefield-damage.ts";

describe("Hextech Ray", () => {
  it("damages a unit at a battlefield", () => {
    expectBattlefieldDamage("ogn-009-298", 3, 0);
  });
});
