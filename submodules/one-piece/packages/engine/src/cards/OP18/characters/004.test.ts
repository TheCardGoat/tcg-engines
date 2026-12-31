import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-004 Karoo", () => {
  test("the first DON!! enables Rush but Life still offers its Trigger at 5000", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["OP18-004"], activeDon: 4 },
      { life: ["OP18-018"] },
    );
    const south = engine.asSouth();
    south.play("OP18-004");
    expect(
      south.expectFailure({
        type: "declareAttack",
        attackerId: south.findOnField("OP18-004"),
        targetId: south.opponentLeader(),
      }).reason,
    ).toBe("The selected attacker cannot attack.");
    south.attachDon("OP18-004");
    south.attack("OP18-004", south.opponentLeader());
    engine.asNorth().declineLifeTrigger();
    expect(south.view().players.north.handCount).toBe(1);
  });
  test("6000 power gives Banish but still allows a Blocker", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["OP18-004"], activeDon: 5 },
      { life: ["OP18-018"], character: ["OP18-024"] },
    );
    const south = engine.asSouth();
    south.play("OP18-004");
    south.attachDon("OP18-004", 2);
    south.attack("OP18-004", south.opponentLeader());
    engine.asNorth().chooseBlocker();
    expect(south.view().players.north.trash[0]?.cardId).toBe("OP18-018");
    expect(south.view().players.north.handCount).toBe(0);
  });
  test("at 7000 power Rush, Banish and Unblockable all apply", () => {
    const south = OnePieceTestEngine.create(
      { hand: ["OP18-004"], activeDon: 6 },
      { life: ["OP18-018"], character: ["OP18-024"] },
    ).asSouth();
    south.play("OP18-004");
    south.attachDon("OP18-004", 3);
    south.attack("OP18-004", south.opponentLeader());
    expect(south.view().players.north.trash[0]?.cardId).toBe("OP18-018");
    expect(south.view().players.north.characters[0]?.rested).toBe(false);
    expect(south.view().battle).toBeNull();
  });
});
