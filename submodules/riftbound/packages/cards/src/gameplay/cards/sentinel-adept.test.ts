import { describe, it } from "vitest";
import { expectWeaponmaster } from "../testing/weaponmaster.ts";

describe("Sentinel Adept", () => {
  it("attaches equipment at a discount when played", () => {
    expectWeaponmaster("sfd-008-221");
  });
});
