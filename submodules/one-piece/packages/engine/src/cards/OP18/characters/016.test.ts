import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-016 Monkey.D.Luffy", () => {
  test("Banish trashes the damaged Life card without a Trigger", () => {
    const south = OnePieceTestEngine.create(
      { character: ["OP18-016"] },
      { life: ["OP18-018"] },
    ).asSouth();
    south.attack("OP18-016", south.opponentLeader());
    expect(south.view().players.north.trash[0]?.cardId).toBe("OP18-018");
    expect(south.view().players.north.handCount).toBe(0);
  });
  test("K.O. can play a 6000-power Alabasta Character without paying its cost", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["OP18-046"] },
      {
        character: [{ cardId: "OP18-016", rested: true }],
        hand: ["OP18-003", "OP18-016", "OP18-035", "OP18-018"],
      },
    );
    const north = engine.asNorth();
    engine.asSouth().attack("OP18-046", north.findOnField("OP18-016"));
    north.chooseCounter();
    const step = north.pendingDecision("effectPlaySelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Missing On K.O. play");
    const seaCat = north.findInZone("hand", "OP18-003");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([seaCat]);
    north.choosePlay(seaCat);
    expect(north.view().players.north.characters[0]?.instanceId).toBe(seaCat);
    expect(north.view().players.north.trash[0]?.cardId).toBe("OP18-016");
  });
});
