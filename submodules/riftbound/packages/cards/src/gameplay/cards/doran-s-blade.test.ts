import { describe, it } from "vitest";
import { expectEquipment } from "../testing/card-equipment.ts";
describe("Doran's Blade", () => {
  it("equips a unit, increases its Might, and follows its movement", () =>
    expectEquipment("sfd-095-221", 2));
});
