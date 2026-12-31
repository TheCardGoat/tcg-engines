import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-019 I Choose to Open This Country to the World!! I Want to Fight on Your Side!!!", () => {
  test("Counter can rest a Character to protect a Land of Wano Leader during the battle", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["EB05-026"] },
      {
        leaderCardId: "OP01-031",
        activeDon: 2,
        hand: ["EB05-019", "EB05-003"],
        character: ["EB05-041", "OP01-095"],
      },
    );
    const north = engine.asNorth();
    engine.asSouth().attack("EB05-026", north.leader());
    north.chooseCounter("EB05-019");
    north.acceptOptional();
    const cost = north.pendingDecision("effectCostRestCards").steps[0];
    if (cost?.kind !== "payCost") throw new Error("Expected rest payment");
    expect(cost.candidates.map((c) => c.ref.id)).toContain("active-don:north:0");
    north.restCards(north.findOnField("EB05-041"));
    expect(north.view().players.north.characters[0]?.rested).toBe(true);
    const pick = north.pendingDecision("effectTargetSelection").steps[0];
    if (pick?.kind !== "selectEntity") throw new Error("Expected Land of Wano targets");
    expect(pick.candidates.filter((c) => c.legal).map((c) => c.ref.id)).toEqual([
      north.leader(),
      north.findOnField("OP01-095"),
    ]);
    north.chooseTargets(north.leader());
    expect(north.view().players.north.leader.power).toBe(9000);
    north.chooseCounter();
    expect(north.view().players.north.leader.power).toBe(5000);
  });

  test("can decline to rest anything after paying for the Event", () => {
    const engine = OnePieceTestEngine.create(
      {},
      { leaderCardId: "OP01-031", activeDon: 1, hand: ["EB05-019", "EB05-003"] },
    );
    const north = engine.asNorth();
    const south = engine.asSouth();
    south.attack(south.leader(), north.leader());
    north.chooseCounter("EB05-019");
    north.declineOptional();
    expect(north.view().players.north.leader.rested).toBe(false);
    expect(north.view().players.north.leader.power).toBe(5000);
    expect(north.view().players.north.restedDon).toBe(1);
  });

  test("Life Trigger plays only a Land of Wano Character of at most 6000 power at three opposing Life", () => {
    const engine = OnePieceTestEngine.create(
      { life: 3 },
      { life: ["EB05-019"], hand: ["OP01-095", "EB01-018", "EB05-032"] },
    );
    const north = engine.asNorth();
    const south = engine.asSouth();
    south.attack(south.leader(), north.leader());
    north.chooseCounter();
    north.activateLifeTrigger();
    const play = north.pendingDecision("effectPlaySelection").steps[0];
    if (play?.kind !== "selectEntity") throw new Error("Expected Wano play");
    expect(play.candidates.filter((c) => c.legal).map((c) => c.ref.id)).toEqual([
      north.findInZone("hand", "OP01-095"),
    ]);
    north.choosePlay("OP01-095");
    expect(north.view().players.north.characters[0]?.cardId).toBe("OP01-095");
    expect(north.view().players.north.trash[0]?.cardId).toBe("EB05-019");
  });

  test("four opposing Life prevent the Trigger play", () => {
    const engine = OnePieceTestEngine.create(
      { life: 4 },
      { life: ["EB05-019"], hand: ["OP01-095"] },
    );
    const north = engine.asNorth();
    const south = engine.asSouth();
    south.attack(south.leader(), north.leader());
    north.chooseCounter();
    north.activateLifeTrigger();
    expect(north.view().players.north.hand.map((c) => c.cardId)).toContain("OP01-095");
    expect(north.hasPendingChoice()).toBe(false);
  });
});
