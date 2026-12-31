import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-007 Smoker", () => {
  test("a Navy Leader gives Smoker 6000 power and banishes a Life Trigger", () => {
    const south = OnePieceTestEngine.create(
      { leaderCardId: "OP10-001", character: ["OP18-007"] },
      { life: ["OP18-018"] },
    ).asSouth();
    expect(south.view().players.south.characters[0]?.power).toBe(6000);
    south.attack("OP18-007", south.opponentLeader());
    expect(south.view().players.north.trash[0]?.cardId).toBe("OP18-018");
    expect(south.view().players.north.handCount).toBe(0);
  });
  test("a different Leader leaves Smoker at printed power and the Life Trigger available", () => {
    const engine = OnePieceTestEngine.create({ character: ["OP18-007"] }, { life: ["OP18-018"] });
    const south = engine.asSouth();
    expect(south.view().players.south.characters[0]?.power).toBe(5000);
    south.attack("OP18-007", south.opponentLeader());
    engine.asNorth().declineLifeTrigger();
    expect(south.view().players.north.handCount).toBe(1);
  });
});
