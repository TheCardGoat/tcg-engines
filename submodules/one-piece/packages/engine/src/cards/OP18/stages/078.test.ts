import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-078 Mini-Merry", () => {
  test("draws and adds one rested DON!!, then distributes one each to at most four recipients", () => {
    const south = OnePieceTestEngine.create({
      hand: ["OP18-078"],
      activeDon: 5,
      character: ["OP18-073", "OP18-062", "OP18-090", "OP18-102"],
      deck: ["OP18-067", "OP18-070"],
    }).asSouth();
    south.play("OP18-078");
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["OP18-067"]);
    south.chooseAddDon(1);
    expect(south.view().players.south.restedDon).toBe(6);
    south.activateMain("OP18-078");
    south.acceptOptional();
    const decision = south.pendingDecision("effectTargetSelection");
    const step = decision.steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Expected DON!! recipients");
    expect(step).toMatchObject({ min: 0, max: 4 });
    expect(step.candidates).toHaveLength(5);
    south.expectFailure({
      type: "resolvePrompt",
      promptId: decision.id,
      selectedIds: step.candidates.map((c) => c.ref.id),
    });
    south.chooseTargets(south.leader(), "OP18-073", "OP18-090", "OP18-102");
    const player = south.view().players.south;
    expect(player.stage?.rested).toBe(true);
    expect(player.restedDon).toBe(2);
    expect(player.leader.attachedDon).toBe(1);
    expect(player.characters.slice(0, 4).map((c) => c?.attachedDon)).toEqual([1, 0, 1, 1]);
  });
  test("declining keeps the Stage active and all DON!! rested", () => {
    const south = OnePieceTestEngine.create({ stage: "OP18-078", restedDon: 3 }).asSouth();
    south.activateMain("OP18-078");
    south.declineOptional();
    expect(south.view().players.south.stage?.rested).toBe(false);
    expect(south.view().players.south.restedDon).toBe(3);
    expect(south.view().players.south.leader.attachedDon).toBe(0);
  });
});
