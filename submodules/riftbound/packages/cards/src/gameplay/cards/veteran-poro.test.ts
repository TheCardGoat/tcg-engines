import { describe, it } from "vitest";
import { expectWeaponmaster } from "../testing/weaponmaster.ts";

describe("Veteran Poro", () => {
  it("attaches equipment at a discount when played", () => {
    expectWeaponmaster("sfd-099-221");
  });
});
