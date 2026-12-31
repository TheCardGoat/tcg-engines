import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-027 Zoro & Sogeking", () => {
  test("an active Luffy Leader with three given DON!! has 7000 base power only on the opposing turn", () => {
    const south = OnePieceTestEngine.create({
      leaderCardId: "OP18-022",
      character: ["OP18-027"],
      activeDon: 3,
    }).asSouth();
    south.attachDon(south.leader(), 3);
    expect(south.view().players.south.leader.power).toBe(8000);
    south.endTurn();
    expect(south.view().players.south.leader.power).toBe(7000);
  });
  test.each([
    ["OP18-022", 2],
    ["OP18-021", 3],
  ] as const)("Leader %s with %i DON!! misses the condition", (leaderCardId, amount) => {
    const south = OnePieceTestEngine.create({
      leaderCardId,
      character: ["OP18-027"],
      activeDon: 3,
    }).asSouth();
    south.attachDon(south.leader(), amount);
    south.endTurn();
    expect(south.view().players.south.leader.power).toBe(5000);
  });
  test("a rested Luffy Leader gets no bonus", () => {
    const south = OnePieceTestEngine.create({
      leaderCardId: "OP18-022",
      character: ["OP18-027"],
      activeDon: 3,
    }).asSouth();
    south.attack(south.leader(), south.opponentLeader());
    south.attachDon(south.leader(), 3);
    south.endTurn();
    expect(south.view().players.south.leader).toMatchObject({ rested: true, power: 5000 });
  });
  test("sets two DON!! active and prevents a cost-six Character from resting through its next turn", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["OP18-027"], activeDon: 5 },
      { character: ["OP18-016", "OP18-029"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.play("OP18-027");
    south.chooseSetActiveDon(2);
    expect(south.view().players.south.activeDon).toBe(2);
    const step = south.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Missing rest restriction targets");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([north.findOnField("OP18-016")]);
    south.chooseTargets("OP18-016");
    south.endTurn();
    expect(
      north.expectFailure({
        type: "declareAttack",
        attackerId: north.findOnField("OP18-016"),
        targetId: south.leader(),
      }).reason,
    ).toBe("The selected attacker cannot attack.");
    north.endTurn();
    south.endTurn();
    north.attack("OP18-016", south.leader());
    expect(north.view().players.north.characters[0]?.rested).toBe(true);
  });
});
