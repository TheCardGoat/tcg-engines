import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-096 I'll Make the Call", () => {
  test("pays the Event cost and three more DON!! to play a Holy Knights Character costing six or less", () => {
    const south = OnePieceTestEngine.create({
      hand: ["OP18-096"],
      activeDon: 4,
      trash: ["OP18-088", "OP18-119", "OP18-095", "OP18-073"],
    }).asSouth();
    const sommers = south.findInZone("trash", "OP18-088");
    south.play("OP18-096");
    south.acceptOptional();
    const step = south.pendingDecision("effectPlaySelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Expected Holy Knights Character");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([sommers]);
    south.choosePlay(sommers);
    expect(south.findOnField("OP18-088")).toBe(sommers);
    expect(south.view().players.south.restedDon).toBe(4);
  });
  test("declining the additional cost only pays for the Event", () => {
    const south = OnePieceTestEngine.create({
      hand: ["OP18-096"],
      activeDon: 4,
      trash: ["OP18-088"],
    }).asSouth();
    south.play("OP18-096");
    south.declineOptional();
    expect(south.view().players.south.activeDon).toBe(3);
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["OP18-088", "OP18-096"]);
  });
  test("the Counter itself is card ten in trash and adds 4000 power for this battle", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["OP18-096", "OP18-073"], activeDon: 1, trash: 9, life: 3 },
      { character: ["OP18-073"] },
      { activeSeat: "north" },
    );
    const south = engine.asSouth();
    engine.asNorth().attack("OP18-073", south.leader());
    south.chooseCounter("OP18-096");
    south.chooseTargets(south.leader());
    expect(south.view().players.south.leader.power).toBe(9000);
    south.chooseCounter();
    expect(south.view().players.south.lifeCount).toBe(3);
    expect(south.view().players.south.leader.power).toBe(5000);
  });
  test("nine cards including the Counter do not give power", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["OP18-096"], activeDon: 1, trash: 8, life: 3 },
      { character: ["OP18-073"] },
      { activeSeat: "north" },
    );
    const south = engine.asSouth();
    engine.asNorth().attack("OP18-073", south.leader());
    south.chooseCounter("OP18-096");
    expect(south.view().players.south.lifeCount).toBe(2);
    expect(south.view().players.south.trash).toHaveLength(9);
  });
});
