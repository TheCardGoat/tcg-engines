import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-058 This Kingdom is Doomed. You Can't Save It!", () => {
  test("returns a chosen friendly Character and its DON!! before placing a cost-four Character on the bottom", () => {
    const engine = OnePieceTestEngine.create(
      {
        hand: ["OP18-058"],
        activeDon: 3,
        character: [{ cardId: "OP18-003", attachedDon: 2 }, "OP18-035"],
      },
      { character: ["OP18-030", "OP18-032"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    const payment = south.findOnField("OP18-003"),
      target = north.findOnField("OP18-030");
    south.play("OP18-058");
    south.acceptOptional();
    south.choose("effectCostReturnCharacter", [payment]);
    expect(south.view().players.south.hand[0]).toMatchObject({
      instanceId: payment,
      attachedDon: 0,
    });
    expect(south.view().players.south.restedDon).toBe(5);
    const step = south.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Missing bottom-deck targets");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([south.findOnField("OP18-035"), target]);
    south.chooseTargets(target);
    expect(north.view().players.north.deckCount).toBe(11);
    // Only a saved match retains the hidden bottom card's identity.
    expect(engine.getState().players.north.deck.at(-1)).toBe(target);
  });
  test("the Life Trigger activates Main without paying its Event cost but still returns a Character", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["OP18-030"] },
      { life: ["OP18-058"], character: ["OP18-003"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.attack(south.leader(), north.leader());
    north.activateLifeTrigger();
    north.acceptOptional();
    expect(north.view().players.north.hand[0]?.cardId).toBe("OP18-003");
    north.chooseTargets("OP18-030");
    expect(south.view().players.south.deckCount).toBe(11);
    expect(north.view().players.north.trash[0]?.cardId).toBe("OP18-058");
    expect(north.view().players.north.restedDon).toBe(0);
  });
  test("declining Main leaves both fields intact", () => {
    const south = OnePieceTestEngine.create(
      { hand: ["OP18-058"], activeDon: 3, character: ["OP18-003"] },
      { character: ["OP18-035"] },
    ).asSouth();
    south.play("OP18-058");
    south.declineOptional();
    expect(south.view().players.south.characters[0]?.cardId).toBe("OP18-003");
    expect(south.view().players.north.characters[0]?.cardId).toBe("OP18-035");
    expect(south.view().players.south.handCount).toBe(0);
  });
});
