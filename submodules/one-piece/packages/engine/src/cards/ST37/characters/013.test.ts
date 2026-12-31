import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("ST37-013 Nefeltari Vivi & Karoo", () => {
  test("a battle K.O. allows a cost-five Character from hand but excludes a cost-six Character and an Event", () => {
    const engine = OnePieceTestEngine.create(
      {},
      {
        character: [{ cardId: "ST37-013", rested: true }],
        hand: ["ST37-012", "ST37-011", "ST37-015"],
      },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.attack(south.leader(), "ST37-013");
    north.chooseCounter();
    const choice = north.pendingDecision("effectPlaySelection").steps[0];
    if (choice?.kind !== "selectEntity") throw new Error("Missing On K.O. play");
    const target = north.findInZone("hand", "ST37-012");
    expect(choice.candidates.map((c) => c.ref.id)).toEqual([target]);
    north.choosePlay(target);
    expect(north.view().players.north.characters[0]?.instanceId).toBe(target);
    expect(north.view().players.north.trash[0]?.cardId).toBe("ST37-013");
    expect(north.view().players.north.activeDon).toBe(0);
  });
  test("once per turn a discard gives a rested DON!! before the opponent chooses a discard from five", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["ST37-013"], hand: ["ST37-008", "ST37-004"], restedDon: 2, activeDon: 1 },
      { hand: ["ST37-002", "ST37-003", "ST37-004", "ST37-005", "ST37-006"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.activateMain("ST37-013");
    south.acceptOptional();
    south.choose("effectCostTrashFromHand", [south.findInZone("hand", "ST37-008")]);
    expect(south.view().players.south.trash[0]?.cardId).toBe("ST37-008");
    south.chooseAmount(1);
    const choice = south.pendingDecision("effectTargetSelection").steps[0];
    if (choice?.kind !== "selectEntity") throw new Error("Missing DON!! recipients");
    expect(choice.candidates.map((c) => c.ref.id)).toEqual([
      south.leader(),
      south.findOnField("ST37-013"),
    ]);
    south.chooseTargets(south.leader());
    expect(south.view().players.south).toMatchObject({
      leader: { attachedDon: 1 },
      activeDon: 1,
      restedDon: 1,
    });
    expect(north.view().players.north.handCount).toBe(5);
    expect(south.hasPendingChoice()).toBe(false);
    north.trashFromHand("ST37-005");
    expect(north.view().players.north.trash[0]?.cardId).toBe("ST37-005");
    expect(north.view().players.north.handCount).toBe(4);
    expect(
      south.expectFailure({
        type: "activateEffect",
        sourceInstanceId: south.findOnField("ST37-013"),
        trigger: "activateMain",
      }).reason,
    ).toBe("This effect has already been used this turn.");
  });
  test("choosing zero DON!! still forces a discard at five cards", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["ST37-013"], hand: ["ST37-008"], restedDon: 1 },
      { hand: ["ST37-002", "ST37-003", "ST37-004", "ST37-005", "ST37-006"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.activateMain("ST37-013");
    south.acceptOptional();
    south.chooseAmount(0);
    north.trashFromHand("ST37-006");
    expect(south.view().players.south.restedDon).toBe(1);
    expect(north.view().players.north.trash[0]?.cardId).toBe("ST37-006");
  });
  test("a Character can receive the DON!! while a four-card opposing hand stays intact", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["ST37-013"], hand: ["ST37-008"], restedDon: 1 },
      { hand: ["ST37-002", "ST37-003", "ST37-004", "ST37-005"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.activateMain("ST37-013");
    south.acceptOptional();
    south.chooseAmount(1);
    south.chooseTargets("ST37-013");
    expect(south.view().players.south.characters[0]?.attachedDon).toBe(1);
    expect(north.hasPendingChoice()).toBe(false);
    expect(north.view().players.north.handCount).toBe(4);
  });
  test("declining keeps both hands and the rested DON!! unchanged", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["ST37-013"], hand: ["ST37-008"], restedDon: 1 },
      { hand: ["ST37-002", "ST37-003", "ST37-004", "ST37-005", "ST37-006"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.activateMain("ST37-013");
    south.declineOptional();
    expect(south.view().players.south.hand[0]?.cardId).toBe("ST37-008");
    expect(south.view().players.south.restedDon).toBe(1);
    expect(north.view().players.north.handCount).toBe(5);
    expect(north.hasPendingChoice()).toBe(false);
  });
});
