import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-005 Belo Betty", () => {
  test("boosts up to three Revolutionary Army Characters that have a Trigger and can trash herself to weaken an opponent", () => {
    const south = OnePieceTestEngine.create(
      {
        hand: ["EB05-005"],
        activeDon: 2,
        character: ["EB05-051", "OP09-100", "OP09-114", "EB05-054"],
      },
      { character: ["EB05-032"] },
    ).asSouth();
    south.play("EB05-005");
    const pick = south.pendingDecision("effectTargetSelection").steps[0];
    if (pick?.kind !== "selectEntity") throw new Error("Expected Revolutionary Army choices");
    expect(pick).toMatchObject({ min: 0, max: 3 });
    expect(pick.candidates.filter((c) => c.legal).map((c) => c.ref.id)).toEqual(
      ["EB05-051", "OP09-100", "OP09-114"].map((c) => south.findOnField(c)),
    );
    south.chooseTargets("EB05-051", "OP09-100", "OP09-114");
    expect(south.view().players.south.characters.map((c) => c?.power)).toEqual([
      6000, 6000, 6000, 4000, 3000,
    ]);
    south.activateMain("EB05-005");
    south.acceptOptional();
    expect(south.view().players.south.trash[0]?.cardId).toBe("EB05-005");
    south.chooseTargets("EB05-032");
    expect(south.view().players.north.characters[0]?.power).toBe(4000);
    south.endTurn();
    expect(south.view().players.north.characters[0]?.power).toBe(6000);
    expect(south.view().players.south.characters[0]?.power).toBe(4000);
  });

  test("declining to trash Belo Betty preserves her and the opposing Character's power", () => {
    const south = OnePieceTestEngine.create(
      { character: ["EB05-005"] },
      { character: ["EB05-032"] },
    ).asSouth();
    south.activateMain("EB05-005");
    south.declineOptional();
    expect(south.view().players.south.characters[0]?.cardId).toBe("EB05-005");
    expect(south.view().players.north.characters[0]?.power).toBe(6000);
  });
});
