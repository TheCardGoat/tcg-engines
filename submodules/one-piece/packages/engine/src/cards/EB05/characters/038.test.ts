import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-038 Russian", () => {
  test("targets one allied Senor Pink and boosts it by 3000 for this turn", () => {
    const south = OnePieceTestEngine.create(
      { hand: ["EB05-038"], activeDon: 1, character: ["OP04-026", "OP10-067", "EB05-003"] },
      { character: ["OP14-065"] },
    ).asSouth();
    south.play("EB05-038");
    const pick = south.pendingDecision("effectTargetSelection").steps[0];
    if (pick?.kind !== "selectEntity") throw new Error("Expected allied Senor Pink choices");
    expect(pick.candidates.filter((c) => c.legal).map((c) => c.ref.id)).toEqual([
      south.findOnField("OP04-026"),
      south.findOnField("OP10-067"),
    ]);
    south.chooseTargets("OP10-067");
    expect(south.view().players.south.characters[0]?.power).toBe(5000);
    expect(south.view().players.south.characters[1]?.power).toBe(9000);
    south.endTurn();
    expect(south.view().players.south.characters[1]?.power).toBe(6000);
  });

  test("may choose no Senor Pink", () => {
    const south = OnePieceTestEngine.create({
      hand: ["EB05-038"],
      activeDon: 1,
      character: ["OP04-026"],
    }).asSouth();
    south.play("EB05-038");
    south.chooseNoTargets();
    expect(south.view().players.south.characters[0]?.power).toBe(5000);
  });
});
