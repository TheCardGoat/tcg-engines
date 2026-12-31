import { describe, it } from "vitest";
import { expectEquipment, expectQuickDraw } from "../testing/card-equipment.ts";
describe("Sterak's Gage", () => {
  it("equips a unit and follows its movement", () => expectEquipment("sfd-056-221", 3));
  it("Quick-Draws onto a unit during an opponent's showdown", () =>
    expectQuickDraw("sfd-056-221", 3));
});
