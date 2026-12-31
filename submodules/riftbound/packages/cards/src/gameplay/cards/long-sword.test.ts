import { describe, it } from "vitest";
import { expectEquipment, expectQuickDraw } from "../testing/card-equipment.ts";
describe("Long Sword", () => {
  it("equips a unit and follows its movement", () => expectEquipment("sfd-022-221", 2));
  it("Quick-Draws onto a unit during an opponent's showdown", () =>
    expectQuickDraw("sfd-022-221", 2));
});
