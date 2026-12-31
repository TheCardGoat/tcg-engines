import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-119 Saint Shamrock", () => {
  test("plays a Holy Knights Character from trash once on the play turn", () => {
    const south = OnePieceTestEngine.create({
      hand: ["OP18-119"],
      activeDon: 8,
      trash: ["OP18-088", "OP18-085", "OP18-065", "OP18-095", "OP18-073"],
    }).asSouth();
    south.play("OP18-119");
    south.activateMain("OP18-119");
    const step = south.pendingDecision("effectPlaySelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Expected cost-six Holy Knights");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([
      south.findInZone("trash", "OP18-088"),
      south.findInZone("trash", "OP18-085"),
    ]);
    south.choosePlay("OP18-088");
    expect(south.view().players.south.characters[1]?.cardId).toBe("OP18-088");
    south.expectFailure({
      type: "activateEffect",
      sourceInstanceId: south.findOnField("OP18-119"),
      trigger: "activateMain",
    });
    expect(south.view().players.south.trash.map((c) => c.cardId)).toContain("OP18-085");
  });
  test("a previous-turn Shamrock cannot activate", () => {
    const south = OnePieceTestEngine.create({
      character: ["OP18-119"],
      trash: ["OP18-085"],
    }).asSouth();
    south.expectFailure({
      type: "activateEffect",
      sourceInstanceId: south.findOnField("OP18-119"),
      trigger: "activateMain",
    });
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["OP18-085"]);
  });
  test("replaying after an own-turn K.O. enables the play-turn activation", () => {
    const south = OnePieceTestEngine.create({
      character: ["OP05-087", "OP18-119"],
      hand: ["OP18-085"],
      activeDon: 1,
    }).asSouth();
    const shamrock = south.findOnField("OP18-119");
    south.attachDon("OP05-087", 1);
    south.attack("OP05-087", south.opponentLeader());
    south.acceptOptional();
    south.acceptOptional();
    expect(south.findOnField("OP18-119")).toBe(shamrock);
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["OP18-085"]);
    south.activateMain("OP18-119");
    south.choosePlay("OP18-085");
    expect(south.view().players.south.characters[2]?.cardId).toBe("OP18-085");
  });
  test("the replayed Character can activate even if the first copy used its effect this turn", () => {
    const south = OnePieceTestEngine.create({
      character: ["OP05-087"],
      hand: ["OP18-119", "OP18-073"],
      trash: ["OP18-085", "OP18-088"],
      activeDon: 9,
    }).asSouth();
    south.play("OP18-119");
    const shamrock = south.findOnField("OP18-119");
    south.activateMain(shamrock);
    south.choosePlay("OP18-085");
    south.attachDon("OP05-087", 1);
    south.attack("OP05-087", south.opponentLeader());
    south.acceptOptional();
    south.choose("effectCostKoCharacter", [shamrock]);
    south.acceptOptional();
    expect(south.findOnField("OP18-119")).toBe(shamrock);
    south.activateMain(shamrock);
    south.choosePlay("OP18-088");
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["OP18-073"]);
    expect(south.findOnField("OP18-085")).toBeDefined();
    expect(south.findOnField("OP18-088")).toBeDefined();
  });
  test("declining On K.O. keeps the payment card and leaves Shamrock in trash", () => {
    const engine = OnePieceTestEngine.create(
      { character: [{ cardId: "OP18-119", rested: true }], hand: ["OP18-065"] },
      { character: ["OP18-062"] },
      { activeSeat: "north" },
    );
    const south = engine.asSouth();
    engine.asNorth().attack("OP18-062", "OP18-119");
    south.declineOptional();
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["OP18-119"]);
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["OP18-065"]);
  });
});
