import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-059 Charlotte Pudding!!", () => {
  test("draws one and protects all 4000 base power Big Mom Pirates in battle through the next opposing End Phase", () => {
    const engine = OnePieceTestEngine.create(
      {
        activeDon: 2,
        hand: ["EB05-059"],
        character: ["EB05-054", "OP03-103", "EB03-051", "EB05-041"].map((cardId) => ({
          cardId,
          rested: true,
        })),
      },
      { character: ["EB05-032", "EB05-015", "EB05-026"] },
    );
    const south = engine.asSouth();
    const north = engine.asNorth();
    south.attachDon("EB05-054");
    expect(south.view().players.south.characters[0]?.power).toBe(5000);
    south.play("EB05-059");
    expect(south.view().players.south.handCount).toBe(1);
    south.endTurn();
    north.attack(north.leader(), "EB05-054");
    north.attack("EB05-032", "OP03-103");
    north.attack("EB05-015", "EB03-051");
    north.attack("EB05-026", "EB05-041");
    expect(
      south
        .view()
        .players.south.characters.filter(Boolean)
        .map((c) => c?.cardId),
    ).toEqual(["EB05-054", "OP03-103"]);
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(
      expect.arrayContaining(["EB03-051", "EB05-041"]),
    );
    north.endTurn();
    south.attack("EB05-054", north.leader());
    south.endTurn();
    north.attack(north.leader(), "EB05-054");
    expect(south.view().players.south.trash.map((c) => c.cardId)).toContain("EB05-054");
  });

  test("protection against battle does not prevent an effect K.O.", () => {
    const engine = OnePieceTestEngine.create(
      { activeDon: 1, hand: ["EB05-059"], character: [{ cardId: "OP03-103", rested: true }] },
      { hand: ["OP02-046"], activeDon: 2 },
    );
    const south = engine.asSouth();
    const north = engine.asNorth();
    south.play("EB05-059");
    south.endTurn();
    north.play("OP02-046");
    north.chooseTargets("OP03-103");
    expect(south.view().players.south.trash.map((c) => c.cardId)).toContain("OP03-103");
  });

  test("FAQ — Linlin sets Daifuku's base power to 8000 at activation, so the protection never applies", () => {
    const engine = OnePieceTestEngine.create({
      activeDon: 1,
      hand: ["EB05-059"],
      character: [{ cardId: "OP17-107", rested: true }, "OP17-112"],
    });
    const south = engine.asSouth();
    const north = engine.asNorth();
    expect(south.view().players.south.characters[0]?.power).toBe(8000);
    south.play("EB05-059");
    south.endTurn();
    expect(south.view().players.south.characters[0]?.power).toBe(4000);
    north.attack(north.leader(), "OP17-107");
    expect(south.view().players.south.trash.map((c) => c.cardId)).toContain("OP17-107");
  });

  test("Life Trigger draws first, then plays a 4000 power Trigger Character even outside Big Mom Pirates", () => {
    const engine = OnePieceTestEngine.create(
      {},
      {
        life: ["EB05-059"],
        hand: ["EB05-041", "OP04-106", "EB05-055", "EB05-029"],
        deck: ["OP03-033", "EB05-003", "EB05-015"],
      },
    );
    const south = engine.asSouth();
    const north = engine.asNorth();
    const drawn = north.findInZone("deck", "OP03-033");
    south.attack(south.leader(), north.leader());
    north.chooseCounter();
    north.activateLifeTrigger();
    const pick = north.pendingDecision("effectPlaySelection").steps[0];
    if (pick?.kind !== "selectEntity") throw new Error("Expected 4000 power Trigger Characters");
    expect(pick.candidates.filter((c) => c.legal).map((c) => c.ref.id)).toEqual([
      north.findInZone("hand", "OP04-106"),
      drawn,
    ]);
    north.choosePlay(drawn);
    expect(north.view().players.north.characters[0]?.instanceId).toBe(drawn);
    expect(north.view().players.north.handCount).toBe(4);
    expect(north.view().players.north.trash[0]?.cardId).toBe("EB05-059");
  });
});
