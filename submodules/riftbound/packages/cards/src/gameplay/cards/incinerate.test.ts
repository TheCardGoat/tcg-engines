import { describe, it } from "vitest";
import { expectBattlefieldDamage } from "../testing/battlefield-damage.ts";

describe("Incinerate", () => {
  it("deals two damage to a battlefield unit", () => {
    expectBattlefieldDamage("ogs-003-024", 2, 0);
  });
});
