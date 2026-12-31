import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-049 Special Hollow", () => {
  test("K.O.s a chosen Thriller Bark Pirates Character and gives an opponent −3 cost for this turn", () => {
    const south = OnePieceTestEngine.create(
      { activeDon: 1, hand: ["EB05-049"], character: ["EB05-043", "OP02-054", "EB05-041"] },
      { character: ["EB05-015"] },
    ).asSouth();
    south.play("EB05-049");
    south.acceptOptional();
    const pick = south.pendingDecision("effectCostKoCharacter").steps[0];
    if (pick?.kind !== "payCost") throw new Error("Expected Thriller Bark K.O. choices");
    const perona = south.findOnField("EB05-043");
    expect(pick.candidates.map((c) => c.ref.id)).toEqual([perona, south.findOnField("OP02-054")]);
    south.choose("effectCostKoCharacter", [perona]);
    expect(south.view().players.south.trash.map((c) => c.instanceId)).toContain(perona);
    south.chooseTargets("EB05-015");
    expect(south.view().players.north.characters[0]?.cost).toBe(2);
    south.chooseOption("effectActionChoice", "1");
    south.chooseTargets("EB05-015");
    expect(south.view().players.north.characters[0]?.rested).toBe(true);
    south.endTurn();
    expect(south.view().players.north.characters[0]?.cost).toBe(5);
  });

  test("declining Main preserves the Character and opposing cost", () => {
    const south = OnePieceTestEngine.create(
      { activeDon: 1, hand: ["EB05-049"], character: ["OP02-054"] },
      { character: ["EB05-015"] },
    ).asSouth();
    south.play("EB05-049");
    south.declineOptional();
    expect(south.view().players.south.characters[0]?.cardId).toBe("OP02-054");
    expect(south.view().players.north.characters[0]?.cost).toBe(5);
  });

  test("Counter can K.O. an allied Thriller Bark Pirate to protect another Character", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["EB05-015"] },
      {
        activeDon: 1,
        hand: ["EB05-049", "EB05-003"],
        character: ["OP02-054", { cardId: "EB05-041", rested: true }],
      },
    );
    const north = engine.asNorth();
    engine.asSouth().attack("EB05-015", "EB05-041");
    north.chooseCounter("EB05-049");
    north.acceptOptional();
    expect(north.view().players.north.trash.map((c) => c.cardId)).toContain("OP02-054");
    const pick = north.pendingDecision("effectTargetSelection").steps[0];
    if (pick?.kind !== "selectEntity") throw new Error("Expected Leader and Character choices");
    expect(pick.candidates.filter((c) => c.legal).map((c) => c.ref.id)).toEqual([
      north.leader(),
      north.findOnField("EB05-041"),
    ]);
    north.chooseTargets("EB05-041");
    expect(north.view().players.north.characters[1]?.power).toBe(8000);
    north.chooseCounter();
    expect(north.view().players.north.characters[1]?.power).toBe(4000);
  });

  test("declining Counter preserves the Character and grants no power", () => {
    const engine = OnePieceTestEngine.create(
      {},
      { activeDon: 1, hand: ["EB05-049", "EB05-003"], character: ["OP02-054"] },
    );
    const north = engine.asNorth();
    const south = engine.asSouth();
    south.attack(south.leader(), north.leader());
    north.chooseCounter("EB05-049");
    north.declineOptional();
    expect(north.view().players.north.characters[0]?.cardId).toBe("OP02-054");
    expect(north.view().players.north.leader.power).toBe(5000);
  });
});
