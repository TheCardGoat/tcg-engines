import { describe, it } from "vitest";
import { expectWeaponmaster } from "../testing/weaponmaster.ts";

describe("Master Bingwen", () => {
  it("attaches equipment at a discount when played", () => {
    expectWeaponmaster("sfd-127-221");
  });
});
