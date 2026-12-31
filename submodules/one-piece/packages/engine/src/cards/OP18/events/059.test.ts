import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-059 I Pray For Your Success.", () => {
  test("Main rests a DON!! and requires a Baroque Works hand card before drawing two", () => {
    const south = OnePieceTestEngine.create({
      hand: ["OP18-059", "OP18-047", "OP18-057", "OP18-003"],
      activeDon: 1,
    }).asSouth();
    south.play("OP18-059");
    south.acceptOptional();
    const cost = south.pendingDecision("effectCostTrashFromHand").steps[0];
    if (cost?.kind !== "payCost") throw new Error("Missing hand cost");
    const payment = south.findInZone("hand", "OP18-047");
    expect(cost.candidates.map((c) => c.ref.id)).toEqual([
      payment,
      south.findInZone("hand", "OP18-057"),
    ]);
    expect(south.view().players.south.deckCount).toBe(10);
    south.choose("effectCostTrashFromHand", [payment]);
    expect(south.view().players.south.restedDon).toBe(1);
    expect(south.view().players.south.trash.map((c) => c.instanceId)).toContain(payment);
    expect(south.view().players.south.deckCount).toBe(8);
    expect(south.view().players.south.handCount).toBe(4);
  });
  test("declining Main preserves both costs and draws nothing", () => {
    const south = OnePieceTestEngine.create({
      hand: ["OP18-059", "OP18-047"],
      activeDon: 1,
    }).asSouth();
    south.play("OP18-059");
    south.declineOptional();
    expect(south.view().players.south.activeDon).toBe(1);
    expect(south.view().players.south.hand[0]?.cardId).toBe("OP18-047");
    expect(south.view().players.south.deckCount).toBe(10);
  });
  test("Counter can discard a non-Baroque Works card and protect a Character for one battle", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["OP18-003"] },
      {
        hand: ["OP18-059", "OP18-003", "OP18-006"],
        character: [{ cardId: "OP18-035", rested: true }],
      },
    );
    const north = engine.asNorth();
    engine.asSouth().attack("OP18-003", "OP18-035");
    north.chooseCounter("OP18-059");
    north.acceptOptional();
    north.choose("effectCostTrashFromHand", [north.findInZone("hand", "OP18-003")]);
    const step = north.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Missing battle bonus targets");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([
      north.leader(),
      north.findOnField("OP18-035"),
    ]);
    north.chooseTargets("OP18-035");
    expect(north.view().players.north.characters[0]?.power).toBe(8000);
    north.chooseCounter();
    expect(north.view().players.north.characters[0]?.power).toBe(5000);
    expect(north.view().players.north.trash.map((c) => c.cardId)).toContain("OP18-003");
  });
  test("declining the Counter cost leaves the hand card and allows damage", () => {
    const engine = OnePieceTestEngine.create({}, { hand: ["OP18-059", "OP18-014"] });
    const north = engine.asNorth();
    engine.asSouth().attack(engine.asSouth().leader(), north.leader());
    north.chooseCounter("OP18-059");
    north.declineOptional();
    expect(north.view().players.north.hand[0]?.cardId).toBe("OP18-014");
    expect(north.view().players.north.lifeCount).toBe(3);
  });
});
