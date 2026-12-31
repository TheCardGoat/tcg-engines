import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-091 Brogy", () => {
  test("the cost-sixteen attacker discards before recovering a cost-two Character", () => {
    const south = OnePieceTestEngine.create(
      { character: ["OP18-091"], hand: ["OP18-092"], trash: ["OP18-063", "OP18-094", "OP18-067"] },
      { life: 5 },
    ).asSouth();
    const zoro = south.findInZone("hand", "OP18-092");
    south.attack("OP18-091", south.opponentLeader());
    south.acceptOptional();
    expect(south.view().players.south.characters[0]?.cost).toBe(16);
    const step = south.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Expected cost-two Character choice");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([
      south.findInZone("trash", "OP18-067"),
      zoro,
    ]);
    south.chooseTargets(zoro);
    expect(south.findInZone("hand", "OP18-092")).toBe(zoro);
    expect(south.view().players.north.lifeCount).toBe(4);
  });
  test("declining keeps the hand and trash unchanged", () => {
    const south = OnePieceTestEngine.create({
      character: ["OP18-091"],
      hand: ["OP18-073"],
      trash: ["OP18-067"],
    }).asSouth();
    south.attack("OP18-091", south.opponentLeader());
    south.declineOptional();
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["OP18-073"]);
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["OP18-067"]);
  });
});
