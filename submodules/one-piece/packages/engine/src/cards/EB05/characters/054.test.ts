import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-054 Charlotte Brulee", () => {
  test("Life Trigger plays up to two Big Mom Pirates Characters with exactly 4000 power", () => {
    const engine = OnePieceTestEngine.create(
      {},
      { life: ["EB05-054"], hand: ["OP03-103", "OP17-107", "EB03-051", "OP03-100", "EB05-041"] },
    );
    const south = engine.asSouth();
    const north = engine.asNorth();
    south.attack(south.leader(), north.leader());
    north.chooseCounter();
    north.activateLifeTrigger();
    const pick = north.pendingDecision("effectPlaySelection").steps[0];
    if (pick?.kind !== "selectEntity") throw new Error("Expected Big Mom Pirates");
    expect(pick).toMatchObject({ min: 0, max: 2 });
    expect(pick.candidates.filter((c) => c.legal).map((c) => c.ref.id)).toEqual([
      north.findInZone("hand", "OP03-103"),
      north.findInZone("hand", "OP17-107"),
    ]);
    north.choosePlay("OP03-103", "OP17-107");
    expect(
      north
        .view()
        .players.north.characters.filter(Boolean)
        .map((c) => c?.cardId),
    ).toEqual(["OP03-103", "OP17-107"]);
    expect(north.view().players.north.trash[0]?.cardId).toBe("EB05-054");
    expect(north.view().players.north.handCount).toBe(3);
  });

  test("choosing no play keeps both eligible cards in hand", () => {
    const engine = OnePieceTestEngine.create(
      {},
      { life: ["EB05-054"], hand: ["OP03-103", "OP17-107"] },
    );
    const north = engine.asNorth();
    const south = engine.asSouth();
    south.attack(south.leader(), north.leader());
    north.chooseCounter();
    north.activateLifeTrigger();
    north.chooseNoPlay();
    expect(north.view().players.north.handCount).toBe(2);
    expect(north.view().players.north.characters.filter(Boolean)).toHaveLength(0);
  });
});
