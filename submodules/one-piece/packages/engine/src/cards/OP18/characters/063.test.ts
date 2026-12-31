import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-063 Kiwi & Mozu", () => {
  test("pays with a cost-five Stage before adding one rested DON!!", () => {
    const south = OnePieceTestEngine.create({
      hand: ["OP18-063"],
      stage: "OP18-075",
      activeDon: 3,
      donDeckCount: 7,
    }).asSouth();
    const stage = south.findInZone("stage", "OP18-075");
    south.play("OP18-063");
    south.acceptOptional();
    expect(south.view().players.south.stage).toBeNull();
    expect(south.findInZone("trash", "OP18-075")).toBe(stage);
    south.chooseAddDon(1);
    expect(south.view().players.south).toMatchObject({
      restedDon: 4,
      activeDon: 0,
      donDeckCount: 6,
    });
  });
  test("declining keeps the Stage and does not add DON!!", () => {
    const south = OnePieceTestEngine.create({
      hand: ["OP18-063"],
      stage: "OP18-075",
      activeDon: 3,
    }).asSouth();
    south.play("OP18-063");
    south.declineOptional();
    expect(south.view().players.south.stage?.cardId).toBe("OP18-075");
    expect(south.view().players.south.restedDon).toBe(3);
  });
  test("a cost-six Stage cannot pay", () => {
    const south = OnePieceTestEngine.create({
      hand: ["OP18-063"],
      stage: "OP06-041",
      activeDon: 3,
    }).asSouth();
    south.play("OP18-063");
    expect(south.hasPendingChoice()).toBe(false);
    expect(south.view().players.south.stage?.cardId).toBe("OP06-041");
    expect(south.view().players.south.restedDon).toBe(3);
  });
});
