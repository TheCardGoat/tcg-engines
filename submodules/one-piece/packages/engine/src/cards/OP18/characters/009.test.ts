import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-009 Super Spot-Billed Duck Troops", () => {
  test("attacks on play, then trades itself for Karoo at nine field DON!!", () => {
    const south = OnePieceTestEngine.create({
      hand: ["OP18-009", "OP18-004", "OP18-003"],
      activeDon: 9,
    }).asSouth();
    south.play("OP18-009");
    south.attack("OP18-009", south.opponentLeader());
    expect(south.view().players.north.lifeCount).toBe(3);
    south.attachDon(south.leader(), 1);
    south.activateMain("OP18-009");
    south.acceptOptional();
    const choice = south.pendingDecision("effectPlaySelection").steps[0];
    if (choice?.kind !== "selectEntity") throw new Error("Missing Karoo choice");
    expect(choice.candidates.map((c) => c.ref.id)).toEqual([south.findInZone("hand", "OP18-004")]);
    south.choosePlay("OP18-004");
    expect(south.view().players.south.trash[0]?.cardId).toBe("OP18-009");
    expect(south.view().players.south.characters[0]?.cardId).toBe("OP18-004");
    expect(south.view().players.south.activeDon).toBe(4);
  });
  test("the trash cost can be paid at eight DON!! but Karoo stays in hand", () => {
    const south = OnePieceTestEngine.create({
      character: ["OP18-009"],
      hand: ["OP18-004"],
      activeDon: 8,
    }).asSouth();
    south.activateMain("OP18-009");
    south.acceptOptional();
    expect(south.view().players.south.trash[0]?.cardId).toBe("OP18-009");
    expect(south.view().players.south.handCount).toBe(1);
    expect(south.hasPendingChoice()).toBe(false);
  });
  test("declining the cost keeps the Troops in play", () => {
    const south = OnePieceTestEngine.create({
      character: ["OP18-009"],
      hand: ["OP18-004"],
      activeDon: 9,
    }).asSouth();
    south.activateMain("OP18-009");
    south.declineOptional();
    expect(south.view().players.south.characters[0]?.cardId).toBe("OP18-009");
    expect(south.view().players.south.handCount).toBe(1);
  });
});
