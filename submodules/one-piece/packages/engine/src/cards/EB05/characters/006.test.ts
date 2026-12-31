import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-006 Miss Buckingham Stussy", () => {
  test("takes top Life before choosing to give an allied Character +3000 once per turn", () => {
    const south = OnePieceTestEngine.create(
      { character: ["EB05-006", "EB05-003"], life: ["EB05-041", "EB05-032"] },
      { character: ["EB05-015"] },
    ).asSouth();
    south.activateMain("EB05-006");
    south.acceptOptional();
    expect(south.view().players.south.hand[0]?.cardId).toBe("EB05-041");
    expect(south.view().players.south.lifeCount).toBe(1);
    south.chooseOption("effectActionChoice", "0");
    const pick = south.pendingDecision("effectTargetSelection").steps[0];
    if (pick?.kind !== "selectEntity") throw new Error("Expected both players' Characters");
    expect(pick.candidates.filter((c) => c.legal)).toHaveLength(3);
    south.chooseTargets("EB05-003");
    expect(south.view().players.south.characters[1]?.power).toBe(6000);
    expect(
      south.expectFailure({
        type: "activateEffect",
        sourceInstanceId: south.findOnField("EB05-006"),
        trigger: "activateMain",
      }).reason,
    ).toBe("This effect has already been used this turn.");
    south.endTurn();
    expect(south.view().players.south.characters[1]?.power).toBe(3000);
  });

  test("can instead give an opposing Character −4000 for this turn", () => {
    const south = OnePieceTestEngine.create(
      { character: ["EB05-006"] },
      { character: ["EB05-015"] },
    ).asSouth();
    south.activateMain("EB05-006");
    south.acceptOptional();
    south.chooseOption("effectActionChoice", "1");
    south.chooseTargets("EB05-015");
    expect(south.view().players.north.characters[0]?.power).toBe(3000);
    south.endTurn();
    expect(south.view().players.north.characters[0]?.power).toBe(7000);
  });

  test("declining the Life cost leaves power unchanged", () => {
    const south = OnePieceTestEngine.create({ character: ["EB05-006"], life: 2 }).asSouth();
    south.activateMain("EB05-006");
    south.declineOptional();
    expect(south.view().players.south.lifeCount).toBe(2);
    expect(south.view().players.south.characters[0]?.power).toBe(2000);
    expect(south.hasPendingChoice()).toBe(false);
  });

  test("FAQ — can weaken an ally or strengthen an opponent", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["EB05-006", "EB05-032"] },
      { character: ["EB05-041"] },
    );
    const south = engine.asSouth();
    south.activateMain("EB05-006");
    south.acceptOptional();
    south.chooseOption("effectActionChoice", "1");
    south.chooseTargets("EB05-032");
    expect(south.view().players.south.characters[1]?.power).toBe(2000);
    south.endTurn();
    engine.asNorth().endTurn();
    south.activateMain("EB05-006");
    south.acceptOptional();
    south.chooseOption("effectActionChoice", "0");
    south.chooseTargets("EB05-041");
    expect(south.view().players.north.characters[0]?.power).toBe(7000);
  });
});
