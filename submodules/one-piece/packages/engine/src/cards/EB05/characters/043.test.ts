import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-043 Perona", () => {
  test("after a battle K.O. Perona can K.O. an opposing Character of cost 6 but not 7", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["EB01-041", "EB05-026"] },
      { character: [{ cardId: "EB05-043", rested: true }] },
    );
    const north = engine.asNorth();
    engine.asSouth().attack("EB05-026", "EB05-043");
    north.chooseOption("effectActionChoice", "0");
    const pick = north.pendingDecision("effectTargetSelection").steps[0];
    if (pick?.kind !== "selectEntity") throw new Error("Expected K.O. targets");
    expect(pick.candidates.filter((c) => c.legal).map((c) => c.ref.id)).toEqual([
      engine.asSouth().findOnField("EB01-041"),
    ]);
    north.chooseTargets("EB01-041");
    expect(north.view().players.south.trash[0]?.cardId).toBe("EB01-041");
    expect(north.view().players.north.trash[0]?.cardId).toBe("EB05-043");
  });

  test("after an effect K.O. Perona can rest an opposing Character instead", () => {
    const engine = OnePieceTestEngine.create(
      { activeDon: 2, hand: ["OP02-046"], character: ["EB01-041", "EB05-026"] },
      { character: [{ cardId: "EB05-043", rested: true }] },
    );
    const south = engine.asSouth();
    const north = engine.asNorth();
    south.play("OP02-046");
    south.chooseTargets("EB05-043");
    north.chooseOption("effectActionChoice", "1");
    const pick = north.pendingDecision("effectTargetSelection").steps[0];
    if (pick?.kind !== "selectEntity") throw new Error("Expected rest targets");
    expect(pick.candidates.filter((c) => c.legal).map((c) => c.ref.id)).toEqual([
      south.findOnField("EB01-041"),
    ]);
    north.chooseTargets("EB01-041");
    expect(north.view().players.south.characters[0]?.rested).toBe(true);
    expect(north.view().players.south.characters[1]?.rested).toBe(false);
  });
});
