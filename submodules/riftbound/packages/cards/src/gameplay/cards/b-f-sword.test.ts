import { describe, it } from "vitest";
import { expectEquipment } from "../testing/card-equipment.ts";
describe("B.F. Sword", () => {
  it("equips a unit, increases its Might, and follows its movement", () =>
    expectEquipment("sfd-161-221", 3));
});
