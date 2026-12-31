import { describe, it } from "vitest";
import { expectBattlefieldDamage } from "../testing/battlefield-damage.ts";

describe("Void Seeker", () => {
  it("damages a unit at a battlefield and draws a card", () => {
    expectBattlefieldDamage("ogn-024-298", 4, 1);
  });
});
