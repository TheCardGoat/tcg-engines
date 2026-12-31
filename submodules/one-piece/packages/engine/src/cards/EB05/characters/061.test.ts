import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-061 Nami", () => {
  test("plays only a red Character of cost 2 or less from hand", () => {
    const south = OnePieceTestEngine.create({
      activeDon: 3,
      hand: ["EB05-061", "ST01-009", "EB05-041", "EB05-009", "EB05-004"],
    }).asSouth();
    south.play("EB05-061");
    const pick = south.pendingDecision("effectPlaySelection").steps[0];
    if (pick?.kind !== "selectEntity") throw new Error("Expected low-cost red Characters");
    expect(pick.candidates.filter((c) => c.legal).map((c) => c.ref.id)).toEqual([
      south.findInZone("hand", "ST01-009"),
    ]);
    south.choosePlay("ST01-009");
    expect(south.view().players.south.characters[1]?.cardId).toBe("ST01-009");
    expect(south.view().players.south.activeDon).toBe(0);
  });

  test("FAQ — can replace Nami's own removal and cannot pay again for a battle K.O. in the same turn", () => {
    const engine = OnePieceTestEngine.create(
      { leaderCardId: "OP03-040", hand: ["EB05-030"], activeDon: 2, character: ["EB05-026"] },
      {
        character: ["EB05-061", { cardId: "EB05-032", rested: true }],
        life: ["OP13-013", "EB05-041"],
      },
    );
    const south = engine.asSouth();
    const north = engine.asNorth();
    const top = north.findInZone("life", "OP13-013");
    south.play("EB05-030");
    south.chooseTargets("EB05-061");
    expect(north.pendingDecision("effectRemovalReplacement").actorId).toBe("north");
    north.chooseOption("effectRemovalReplacement", "yes");
    expect(north.view().players.north.hand[0]?.instanceId).toBe(top);
    expect(north.view().players.north.characters[0]?.cardId).toBe("EB05-061");
    south.attack("EB05-026", "EB05-032");
    expect(north.view().players.north.trash[0]?.cardId).toBe("EB05-032");
    expect(north.view().players.north.lifeCount).toBe(1);
    expect(north.hasPendingChoice()).toBe(false);
  });

  test("declining a return to hand preserves the use for a 6000 base power battle K.O.", () => {
    const engine = OnePieceTestEngine.create(
      { leaderCardId: "OP03-040", hand: ["EB05-030"], activeDon: 2, character: ["EB05-026"] },
      {
        character: ["EB05-061", "EB05-003", { cardId: "EB05-032", rested: true }],
        life: ["EB05-015", "EB05-041"],
      },
    );
    const south = engine.asSouth();
    const north = engine.asNorth();
    south.play("EB05-030");
    south.chooseTargets("EB05-003");
    north.chooseOption("effectRemovalReplacement", "no");
    expect(north.view().players.north.hand[0]?.cardId).toBe("EB05-003");
    expect(north.view().players.north.lifeCount).toBe(2);
    south.attack("EB05-026", "EB05-032");
    north.chooseCounter();
    north.chooseOption("battleKoReplacement", "yes");
    expect(north.view().players.north.characters[2]?.cardId).toBe("EB05-032");
    expect(north.view().players.north.hand.map((c) => c.cardId)).toContain("EB05-015");
    expect(north.view().players.north.lifeCount).toBe(1);
  });

  test("can replace an opposing effect K.O. but only once across two effects", () => {
    const engine = OnePieceTestEngine.create(
      { activeDon: 4, hand: ["OP02-046", "OP02-046"] },
      { character: ["EB05-061", { cardId: "EB05-032", rested: true }], life: 2 },
    );
    const south = engine.asSouth();
    const north = engine.asNorth();
    south.play("OP02-046");
    south.chooseTargets("EB05-032");
    north.acceptKoReplacement();
    expect(north.view().players.north.characters[1]?.cardId).toBe("EB05-032");
    expect(north.view().players.north.lifeCount).toBe(1);
    south.play("OP02-046");
    south.chooseTargets("EB05-032");
    expect(north.view().players.north.trash[0]?.cardId).toBe("EB05-032");
    expect(north.hasPendingChoice()).toBe(false);
  });

  test("FAQ — at zero Life an opponent can remove Nami without a replacement", () => {
    const engine = OnePieceTestEngine.create(
      { leaderCardId: "OP03-040", hand: ["EB05-030"], activeDon: 2 },
      { character: ["EB05-061"], life: 0 },
    );
    const south = engine.asSouth();
    const north = engine.asNorth();
    south.play("EB05-030");
    south.chooseTargets("EB05-061");
    expect(north.hasPendingChoice()).toBe(false);
    expect(north.view().players.north.hand[0]?.cardId).toBe("EB05-061");
  });

  test("cannot protect a 7000 base power Character or replace one's own return to hand", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["EB05-026"] },
      {
        leaderCardId: "OP03-040",
        character: ["EB05-061", { cardId: "EB05-015", rested: true }],
        activeDon: 2,
        hand: ["EB05-030"],
        life: 2,
      },
    );
    const south = engine.asSouth();
    const north = engine.asNorth();
    south.attack("EB05-026", "EB05-015");
    north.chooseCounter();
    expect(north.view().players.north.trash[0]?.cardId).toBe("EB05-015");
    south.endTurn();
    north.play("EB05-030");
    north.chooseTargets("EB05-061");
    expect(north.hasPendingChoice()).toBe(false);
    expect(north.view().players.north.hand.map((c) => c.cardId)).toContain("EB05-061");
    expect(north.view().players.north.lifeCount).toBe(2);
  });

  test("can protect a 6000 base power Character with a larger current power from an opponent's effect", () => {
    const engine = OnePieceTestEngine.create(
      { leaderCardId: "OP03-040", activeDon: 2, hand: ["EB05-030"] },
      { leaderCardId: "OP10-001", character: ["EB05-061", "EB02-034"], life: 2 },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    expect(north.view().players.north.characters[1]?.power).toBe(7000);
    south.play("EB05-030");
    south.chooseTargets("EB02-034");
    north.chooseOption("effectRemovalReplacement", "yes");
    expect(north.view().players.north.characters[1]?.cardId).toBe("EB02-034");
    expect(north.view().players.north.lifeCount).toBe(1);
  });
});
