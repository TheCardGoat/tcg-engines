import { describe, it } from "vitest";
import { expectBattlefieldDamage } from "../testing/battlefield-damage.ts";

describe("Falling Comet", () => {
  it("damages a unit at a battlefield", () => {
    expectBattlefieldDamage("ogn-085-298", 6, 0);
  });
});
