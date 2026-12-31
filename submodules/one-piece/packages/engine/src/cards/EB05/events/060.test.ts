import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-060 Take Care of Lilith!!!", () => {
  test("trashes one cost 5 or higher Egghead Character and puts the top deck card on top of Life", () => {
    const engine = OnePieceTestEngine.create({
      hand: ["EB05-060"],
      activeDon: 1,
      character: ["EB03-058", "EB03-059", "EB05-050", "EB05-015"],
      life: 2,
      deck: ["EB05-041", "EB05-026", "EB05-032"],
    });
    const south = engine.asSouth();
    const north = engine.asNorth();
    const top = south.findInZone("deck", "EB05-041");
    south.play("EB05-060");
    south.acceptOptional();
    const pick = south.pendingDecision("effectCostTrashCharacter").steps[0];
    if (pick?.kind !== "payCost") throw new Error("Expected eligible Egghead Characters");
    const lilith = south.findOnField("EB03-058");
    expect(pick.candidates.map((c) => c.ref.id)).toEqual([lilith, south.findOnField("EB03-059")]);
    south.choose("effectCostTrashCharacter", [lilith]);
    expect(south.view().players.south.trash.map((c) => c.instanceId)).toContain(lilith);
    south.chooseAmount(1, "effectAddToLifeFromDeck");
    expect(south.view().players.south.lifeCount).toBe(3);
    south.endTurn();
    north.attack(north.leader(), south.leader());
    expect(south.view().players.south.hand[0]?.instanceId).toBe(top);
  });

  test("declining Main keeps Lilith and the original Life count", () => {
    const south = OnePieceTestEngine.create({
      hand: ["EB05-060"],
      activeDon: 1,
      character: ["EB03-058"],
      life: 2,
    }).asSouth();
    south.play("EB05-060");
    south.declineOptional();
    expect(south.view().players.south.characters[0]?.cardId).toBe("EB03-058");
    expect(south.view().players.south.lifeCount).toBe(2);
  });

  test("Counter turns the top Life face-up before choosing a Leader or Character for +4000", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["EB05-026"] },
      {
        hand: ["EB05-060", "EB05-003"],
        activeDon: 1,
        character: ["EB05-041"],
        life: ["EB05-015", "EB05-026"],
      },
    );
    const south = engine.asSouth();
    const north = engine.asNorth();
    south.attack("EB05-026", north.leader());
    north.chooseCounter("EB05-060");
    north.acceptOptional();
    expect(south.view().players.north.life[0]?.cardId).toBe("EB05-015");
    expect(south.view().players.north.life[1]?.hidden).toBe(true);
    const pick = north.pendingDecision("effectTargetSelection").steps[0];
    if (pick?.kind !== "selectEntity") throw new Error("Expected allied targets");
    expect(pick.candidates.filter((c) => c.legal).map((c) => c.ref.id)).toEqual([
      north.leader(),
      north.findOnField("EB05-041"),
    ]);
    north.chooseTargets(north.leader());
    expect(north.view().players.north.leader.power).toBe(9000);
    north.chooseCounter();
    expect(north.view().players.north.leader.power).toBe(5000);
  });

  test("declining Counter preserves face-down Life and gives no power", () => {
    const engine = OnePieceTestEngine.create(
      {},
      { hand: ["EB05-060", "EB05-003"], activeDon: 1, life: ["EB05-015"] },
    );
    const south = engine.asSouth();
    const north = engine.asNorth();
    south.attack(south.leader(), north.leader());
    north.chooseCounter("EB05-060");
    north.declineOptional();
    expect(north.view().players.north.leader.power).toBe(5000);
    expect(south.view().players.north.life[0]?.hidden).toBe(true);
  });

  test("the Counter cannot turn a lower Life card face-up if the top is already face-up", () => {
    const engine = OnePieceTestEngine.create(
      {},
      {
        activeDon: 1,
        hand: ["EB05-060", "EB05-003"],
        life: [{ cardId: "EB05-015", faceUp: true, publicKnowledge: true }, "EB05-041"],
      },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.attack(south.leader(), north.leader());
    north.chooseCounter("EB05-060");
    expect(north.view().players.north.leader.power).toBe(5000);
    expect(south.view().players.north.life[1]?.hidden).toBe(true);
    north.chooseCounter();
    expect(north.view().players.north.lifeCount).toBe(1);
  });
});
