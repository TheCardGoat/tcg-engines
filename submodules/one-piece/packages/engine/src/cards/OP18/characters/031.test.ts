import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-031 Nico Robin", () => {
  test("an active Robin can save herself, then cannot pay again while rested", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["OP18-057", "OP18-057"], activeDon: 8 },
      { character: ["OP18-031", "OP18-003"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.play("OP18-057");
    south.chooseTargets("OP18-031");
    north.chooseOption("effectRemovalReplacement", "yes");
    expect(north.view().players.north.characters[0]).toMatchObject({
      cardId: "OP18-031",
      rested: true,
    });
    south.play("OP18-057");
    south.chooseTargets("OP18-003");
    expect(north.view().players.north.hand[0]?.cardId).toBe("OP18-003");
    expect(north.hasPendingChoice()).toBe(false);
  });
  test("Robin can protect a different Character from an opponent's effect K.O.", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["OP18-040"], activeDon: 4 },
      { character: ["OP18-031", { cardId: "OP18-003", rested: true }] },
    );
    const north = engine.asNorth();
    engine.asSouth().play("OP18-040");
    engine.asSouth().chooseTargets("OP18-003");
    north.acceptKoReplacement();
    expect(north.view().players.north.characters[0]?.rested).toBe(true);
    expect(north.view().players.north.characters[1]?.cardId).toBe("OP18-003");
    expect(north.view().players.north.trash).toHaveLength(0);
  });
  test("at turn end sets a Water Seven card and one friendly DON!! active together", () => {
    const engine = OnePieceTestEngine.create(
      { leaderCardId: "OP18-022", character: ["OP18-031", "OP18-003"], restedDon: 2 },
      { restedDon: 1 },
    );
    const south = engine.asSouth();
    south.attack(south.leader(), south.opponentLeader());
    south.endTurn();
    const card = south.pendingDecision("effectSimultaneousStateSelection").steps[0];
    if (card?.kind !== "selectEntity") throw new Error("Missing Water Seven choice");
    expect(card.candidates.map((c) => c.ref.id)).toEqual([
      south.leader(),
      south.findOnField("OP18-031"),
    ]);
    south.choose("effectSimultaneousStateSelection", [south.leader()]);
    expect(south.view().players.south.leader.rested).toBe(true);
    const don = south.pendingDecision("effectSimultaneousStateSelection").steps[0];
    if (don?.kind !== "selectEntity") throw new Error("Missing DON!! choice");
    expect(don.candidates).toHaveLength(2);
    south.choose("effectSimultaneousStateSelection", [don.candidates[0]!.ref.id]);
    expect(south.view().players.south.leader.rested).toBe(false);
    expect(south.view().players.south.activeDon).toBe(1);
    expect(south.view().players.south.restedDon).toBe(1);
  });
});
