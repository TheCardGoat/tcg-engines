import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-052 Gloriosa", () => {
  test("FAQ — can trash Gloriosa at zero Life before defeat is checked", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["EB05-032"] },
      { character: ["EB05-052"], life: 0 },
    );
    const south = engine.asSouth();
    const north = engine.asNorth();
    const gloriosa = north.findOnField("EB05-052");
    south.attack(south.leader(), north.leader());
    expect(north.pendingDecision("damageReplacement").actorId).toBe("north");
    north.chooseOption("damageReplacement", gloriosa);
    expect(north.view().status).toBe("active");
    expect(north.view().players.north.lifeCount).toBe(0);
    expect(north.view().players.north.trash[0]?.instanceId).toBe(gloriosa);
    expect(north.view().battle).toBeNull();
    south.attack("EB05-032", north.leader());
    expect(north.view().winner).toBe("south");
  });

  test("FAQ — one payment replaces both points of Double Attack without exposing Life", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["OP02-087"] },
      { life: ["EB05-051", "EB05-003"], character: ["EB05-052"] },
    );
    const north = engine.asNorth();
    engine.asSouth().attack("OP02-087", north.leader());
    north.chooseOption("damageReplacement", north.findOnField("EB05-052"));
    expect(north.view().players.north.lifeCount).toBe(2);
    expect(north.view().players.north.handCount).toBe(0);
    expect(north.view().players.north.trash[0]?.cardId).toBe("EB05-052");
    expect(north.view().battle).toBeNull();
    expect(north.view().prompts).toHaveLength(0);
  });

  test("FAQ — replaces effect damage from Nico Robin's On K.O.", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["EB05-026", "EB05-052"], life: 2 },
      { character: [{ cardId: "EB03-055", rested: true }] },
    );
    const south = engine.asSouth();
    const north = engine.asNorth();
    south.attack("EB05-026", "EB03-055");
    north.acceptOptional();
    expect(south.pendingDecision("damageReplacement").actorId).toBe("south");
    south.chooseOption("damageReplacement", south.findOnField("EB05-052"));
    expect(south.view().players.south.lifeCount).toBe(2);
    expect(south.view().players.south.trash[0]?.cardId).toBe("EB05-052");
    expect(north.view().players.north.trash[0]?.cardId).toBe("EB03-055");
    expect(south.view().battle).toBeNull();
  });

  test("skipping once allows both points of damage and leaves Gloriosa for another attack", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["OP02-087"] },
      { life: ["EB05-003", "EB05-015"], character: ["EB05-052"] },
    );
    const south = engine.asSouth();
    const north = engine.asNorth();
    const gloriosa = north.findOnField("EB05-052");
    south.attack("OP02-087", north.leader());
    north.chooseOption("damageReplacement", "skip");
    expect(north.view().players.north.lifeCount).toBe(0);
    expect(north.view().players.north.hand.map((c) => c.cardId)).toEqual(["EB05-003", "EB05-015"]);
    expect(north.view().players.north.characters[0]?.instanceId).toBe(gloriosa);
    south.attack(south.leader(), north.leader());
    north.chooseCounter();
    north.chooseOption("damageReplacement", gloriosa);
    expect(north.view().status).toBe("active");
  });

  test("two copies allow a saved choice of which physical Character to trash", () => {
    const engine = OnePieceTestEngine.create({}, { life: 2, character: ["EB05-052", "EB05-052"] });
    const south = engine.asSouth();
    const north = engine.asNorth();
    const first = north.view().players.north.characters[0]?.instanceId;
    const second = north.view().players.north.characters[1]?.instanceId;
    if (!first || !second) throw new Error("Expected both Gloriosa copies");
    south.attack(south.leader(), north.leader());
    const choice = north.pendingDecision("damageReplacement").steps[0];
    if (choice?.kind !== "chooseOption") throw new Error("Expected replacement choices");
    expect(choice.options.map((o) => o.id).sort()).toEqual(["skip", first, second].sort());
    const resumed = OnePieceTestEngine.fromState(structuredClone(engine.getState())).asNorth();
    resumed.chooseOption("damageReplacement", second);
    expect(resumed.view().players.north.trash[0]?.instanceId).toBe(second);
    expect(resumed.view().players.north.characters[0]?.instanceId).toBe(first);
    expect(resumed.view().players.north.lifeCount).toBe(2);
    expect(resumed.hasPendingChoice()).toBe(false);
  });

  test("a negated Gloriosa cannot replace damage", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["EB05-021"] },
      { life: 2, character: ["EB05-052"] },
    );
    const south = engine.asSouth();
    const north = engine.asNorth();
    south.attack("EB05-021", north.leader());
    south.chooseTargets("EB05-052");
    expect(north.hasPendingChoice()).toBe(false);
    expect(north.view().players.north.characters[0]?.cardId).toBe("EB05-052");
    expect(north.view().players.north.lifeCount).toBe(1);
  });

  test("as a Life Trigger, draws two then trashes one", () => {
    const engine = OnePieceTestEngine.create(
      {},
      { life: ["EB05-052"], deck: ["EB05-003", "EB05-041", "EB05-032"] },
    );
    const south = engine.asSouth();
    const north = engine.asNorth();
    south.attack(south.leader(), north.leader());
    north.activateLifeTrigger();
    expect(north.view().players.north.handCount).toBe(2);
    north.trashFromHand("EB05-041");
    expect(north.view().players.north.hand[0]?.cardId).toBe("EB05-003");
    expect(new Set(north.view().players.north.trash.map((c) => c.cardId))).toEqual(
      new Set(["EB05-041", "EB05-052"]),
    );
  });

  test("replaced damage triggers neither Ace's draw nor Gaimon's reaction", () => {
    const engine = OnePieceTestEngine.create(
      { leaderCardId: "OP13-002", character: ["EB05-052"], activeDon: 1, life: 2 },
      { character: ["OP03-043", "EB05-026", "EB05-015"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.attachDon(south.leader());
    south.endTurn();
    north.attack("EB05-026", south.leader());
    south.chooseOption("damageReplacement", south.findOnField("EB05-052"));
    expect(south.view().players.south.handCount).toBe(0);
    expect(south.view().players.south.lifeCount).toBe(2);
    expect(north.hasPendingChoice()).toBe(false);
    north.attack("EB05-015", south.leader());
    north.declineOptional();
    expect(south.view().players.south.handCount).toBe(2);
    expect(south.view().players.south.lifeCount).toBe(1);
  });

  test("skipping the replacement allows effect damage and resumes the battle", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["EB05-026", "EB05-052"], life: 2 },
      { character: [{ cardId: "EB03-055", rested: true }] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.attack("EB05-026", "EB03-055");
    north.acceptOptional();
    south.chooseOption("damageReplacement", "skip");
    expect(south.view().players.south.lifeCount).toBe(1);
    expect(south.view().players.south.characters[1]?.cardId).toBe("EB05-052");
    expect(south.view().battle).toBeNull();
    expect(south.view().prompts).toHaveLength(0);
  });
});
