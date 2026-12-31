import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-084 Saint Gunko", () => {
  test("reveals a Holy Knights card, trashes the others, then spends four DON!! to play a cost-six Character", () => {
    const engine = OnePieceTestEngine.create({
      hand: ["OP18-084"],
      activeDon: 5,
      deck: ["OP18-088", "OP18-119", "OP18-095", "OP18-073", "OP18-085"],
    });
    const south = engine.asSouth();
    const sommers = south.findInZone("deck", "OP18-088");
    south.play("OP18-084");
    const search = south.pendingDecision("effectSearchSelection").steps[0];
    if (search?.kind !== "selectEntity") throw new Error("Expected search");
    expect(search.candidates.filter((c) => c.legal).map((c) => c.publicInfo?.cardId)).toEqual([
      "OP18-088",
      "OP18-119",
      "OP18-095",
    ]);
    south.chooseSearch("OP18-095");
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["OP18-095"]);
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual([
      "OP18-088",
      "OP18-119",
      "OP18-073",
    ]);
    expect(south.view().players.south.deckCount).toBe(1);
    south.activateMain("OP18-084");
    south.acceptOptional();
    const play = south.pendingDecision("effectPlaySelection").steps[0];
    if (play?.kind !== "selectEntity") throw new Error("Expected Holy Knights play");
    expect(play.candidates.map((c) => c.ref.id)).toEqual([sommers]);
    south.choosePlay(sommers);
    expect(south.findOnField("OP18-088")).toBe(sommers);
    expect(south.view().players.south.restedDon).toBe(5);
  });
  test("declining the activation keeps DON!! and the Character in trash", () => {
    const south = OnePieceTestEngine.create({
      character: ["OP18-084"],
      activeDon: 4,
      trash: ["OP18-088"],
    }).asSouth();
    south.activateMain("OP18-084");
    south.declineOptional();
    expect(south.view().players.south.activeDon).toBe(4);
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["OP18-088"]);
  });
});
