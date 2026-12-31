import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("ST38-008 Mr.0(Crocodile)", () => {
  test("plays cost-five Former Baroque Works from trash, then K.O.s a cost-five foe when Crocodile is K.O.'d", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["ST38-008"], activeDon: 7, trash: ["OP02-064", "ST38-013", "ST38-015", "OP18-073"] },
      { hand: ["EB01-039"], activeDon: 3, character: ["OP18-073", "OP18-100"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    const ally = south.findInZone("trash", "OP02-064");
    south.play("ST38-008");
    south.chooseOption("effectActionChoice", "0");
    const play = south.pendingDecision("effectPlaySelection").steps[0];
    if (play?.kind !== "selectEntity") throw new Error("Expected Baroque Works choice");
    expect(play.candidates.map((c) => c.ref.id)).toEqual([ally]);
    south.choosePlay(ally);
    expect(south.findOnField("OP02-064")).toBe(ally);
    south.endTurn();
    north.play("EB01-039");
    north.chooseTargets("ST38-008");
    south.chooseOption("effectActionChoice", "1");
    const ko = south.pendingDecision("effectTargetSelection").steps[0];
    if (ko?.kind !== "selectEntity") throw new Error("Expected cost-five K.O. target");
    expect(ko.candidates.map((c) => c.ref.id)).toEqual([north.findOnField("OP18-073")]);
    south.chooseTargets("OP18-073");
    expect(north.view().players.north.trash.map((c) => c.cardId)).toContain("OP18-073");
  });
  test("can instead K.O. on play and play a Character on K.O.", () => {
    const engine = OnePieceTestEngine.create(
      { leaderCardId: "ST38-001", hand: ["ST38-008"], activeDon: 7, trash: ["ST38-002"] },
      { character: ["OP18-073"] },
    );
    const south = engine.asSouth();
    south.play("ST38-008");
    south.chooseOption("effectActionChoice", "1");
    south.chooseTargets("OP18-073");
    expect(south.view().players.north.trash.map((c) => c.cardId)).toEqual(["OP18-073"]);
    south.activateMain("ST38-001");
    south.acceptOptional();
    south.chooseOption("effectActionChoice", "0");
    south.choosePlay("ST38-002");
    expect(south.view().players.south.characters[0]?.cardId).toBe("ST38-002");
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["ST38-008"]);
  });
});
