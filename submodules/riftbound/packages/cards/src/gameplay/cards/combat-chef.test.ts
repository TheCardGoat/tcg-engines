import { describe, it } from "vitest";
import { expectWeaponmaster } from "../testing/weaponmaster.ts";

describe("Combat Chef", () => {
  it("attaches equipment at a discount when played", () => {
    expectWeaponmaster("sfd-092-221");
  });
});
