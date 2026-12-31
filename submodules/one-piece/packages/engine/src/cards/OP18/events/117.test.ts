import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-117 Buster Call", () => {
  test("pays all Life and clears both fields before playing five different Vice Admirals from deck and trash, then shuffles", () => {
    const engine = OnePieceTestEngine.create(
      {
        leaderCardId: "OP18-079",
        hand: ["OP18-117"],
        activeDon: 10,
        life: ["OP18-104", "OP18-067", "OP18-073"],
        character: ["OP18-098", "OP18-080"],
        stage: "OP18-075",
        trash: ["OP18-106", "OP18-111"],
        deck: ["OP18-111", "OP18-112", "OP18-062", "OP18-090"],
      },
      { character: ["OP18-080", "OP18-098"], stage: "OP18-097" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    const onigumo = south.findOnField("OP18-098");
    const strawberry = south.findInZone("life", "OP18-104");
    const doberman = south.findInZone("trash", "OP18-106");
    const momonga = south.findInZone("deck", "OP18-111");
    const otherMomonga = south.findInZone("trash", "OP18-111");
    const yamakaji = south.findInZone("deck", "OP18-112");
    south.play("OP18-117");
    south.acceptOptional();
    expect(south.view().players.south.lifeCount).toBe(0);
    expect(south.view().players.south.characters.every((c) => !c)).toBe(true);
    expect(north.view().players.north.characters.every((c) => !c)).toBe(true);
    expect(south.view().players.south.stage?.cardId).toBe("OP18-075");
    expect(north.view().players.north.stage?.cardId).toBe("OP18-097");
    expect(north.view().players.north.handCount).toBe(0);
    const decision = south.pendingDecision("effectPlaySelection");
    const step = decision.steps[0];
    if (step?.kind !== "selectEntity")
      throw new Error("Expected Vice Admirals from deck and trash");
    expect(step).toMatchObject({ min: 0, max: 5 });
    expect(new Set(step.candidates.map((c) => c.ref.id))).toEqual(
      new Set([onigumo, strawberry, doberman, momonga, otherMomonga, yamakaji]),
    );
    expect(north.view().logs.some((l) => l.message.includes("shuffles"))).toBe(false);
    south.expectFailure({
      type: "resolvePrompt",
      promptId: decision.id,
      selectedIds: [momonga, otherMomonga],
    });
    south.choosePlay(onigumo, strawberry, doberman, momonga, yamakaji);
    expect(new Set(south.view().players.south.characters.map((c) => c?.instanceId))).toEqual(
      new Set([onigumo, strawberry, doberman, momonga, yamakaji]),
    );
    expect(south.view().players.south.deckCount).toBe(2);
    expect(south.findInZone("trash", "OP18-111")).toBe(otherMomonga);
    expect(north.view().players.north.trash.map((c) => c.cardId)).toEqual(["OP18-080", "OP18-098"]);
    expect(
      north
        .view()
        .logs.some((l) => l.sourceCardId === "OP18-117" && l.message.includes("shuffles")),
    ).toBe(true);
  });
  test("a paid effect still shuffles after choosing zero Vice Admirals", () => {
    const south = OnePieceTestEngine.create(
      { leaderCardId: "OP18-079", hand: ["OP18-117"], activeDon: 10, life: 1, trash: ["OP18-111"] },
      { character: ["OP18-073"] },
    ).asSouth();
    south.play("OP18-117");
    south.chooseNoPlay();
    expect(south.view().players.south.lifeCount).toBe(0);
    expect(south.view().players.north.trash.map((c) => c.cardId)).toEqual(["OP18-073"]);
    expect(
      south
        .view()
        .logs.some((l) => l.sourceCardId === "OP18-117" && l.message.includes("shuffles")),
    ).toBe(true);
  });
  test("a different Leader can pay the Life cost but cannot clear fields, play or shuffle", () => {
    const south = OnePieceTestEngine.create(
      { hand: ["OP18-117"], activeDon: 10, life: 2, trash: ["OP18-111"] },
      { character: ["OP18-073"] },
    ).asSouth();
    south.play("OP18-117");
    south.acceptOptional();
    expect(south.view().players.south.lifeCount).toBe(0);
    expect(south.view().players.north.characters[0]?.cardId).toBe("OP18-073");
    expect(south.hasPendingChoice()).toBe(false);
    expect(south.view().logs.some((l) => l.message.includes("shuffles"))).toBe(false);
  });
  test("at zero Life the Event is trashed with no effect", () => {
    const south = OnePieceTestEngine.create(
      { leaderCardId: "OP18-079", hand: ["OP18-117"], activeDon: 10, life: 0 },
      { character: ["OP18-073"] },
    ).asSouth();
    south.play("OP18-117");
    expect(south.hasPendingChoice()).toBe(false);
    expect(south.view().players.south.restedDon).toBe(10);
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["OP18-117"]);
    expect(south.view().players.north.characters[0]?.cardId).toBe("OP18-073");
    expect(south.view().logs.some((l) => l.message.includes("shuffles"))).toBe(false);
  });
  test("declining keeps all Life and both fields", () => {
    const south = OnePieceTestEngine.create(
      {
        leaderCardId: "OP18-079",
        hand: ["OP18-117"],
        activeDon: 10,
        life: 3,
        character: ["OP18-104"],
      },
      { character: ["OP18-073"] },
    ).asSouth();
    south.play("OP18-117");
    south.declineOptional();
    expect(south.view().players.south.lifeCount).toBe(3);
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["OP18-117"]);
    expect(south.view().players.south.characters[0]?.cardId).toBe("OP18-104");
    expect(south.view().players.north.characters[0]?.cardId).toBe("OP18-073");
    expect(south.view().logs.some((l) => l.message.includes("shuffles"))).toBe(false);
  });
});
