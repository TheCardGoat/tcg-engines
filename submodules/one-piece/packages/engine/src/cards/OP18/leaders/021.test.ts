import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-021 Franky", () => {
  test("a Stage in hand can Counter for 3000 without paying its play cost", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["OP18-016"] },
      { leaderCardId: "OP18-021", hand: ["OP06-041", "OP18-003"] },
    );
    const north = engine.asNorth();
    engine.asSouth().attack("OP18-016", north.leader());
    north.chooseCounter("OP06-041");
    expect(north.view().battle?.counterTotal).toBe(3000);
    expect(north.view().players.north.trash[0]?.cardId).toBe("OP06-041");
    north.chooseCounter();
    expect(north.view().players.north.lifeCount).toBe(4);
  });
  test("a Stage can protect a Character without changing the printed Character Counter", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["OP18-003"] },
      {
        leaderCardId: "OP18-021",
        hand: ["OP05-040", "OP18-002"],
        character: [{ cardId: "OP18-006", rested: true }],
      },
    );
    const north = engine.asNorth();
    engine.asSouth().attack("OP18-003", "OP18-006");
    north.chooseCounter("OP18-002");
    expect(north.view().battle?.counterTotal).toBe(1000);
    north.chooseCounter("OP05-040");
    expect(north.view().players.north.characters[0]?.cardId).toBe("OP18-006");
    expect(north.view().players.north.trash).toHaveLength(2);
  });
  test("returns one DON!! to play a cost-five Stage once per turn", () => {
    const south = OnePieceTestEngine.create({
      leaderCardId: "OP18-021",
      hand: ["OP05-040", "OP06-041", "OP18-003"],
      activeDon: 3,
    }).asSouth();
    south.activateMain(south.leader());
    south.acceptOptional();
    const stage = south.findInZone("hand", "OP05-040");
    const choice = south.pendingDecision("effectPlaySelection").steps[0];
    if (choice?.kind !== "selectEntity") throw new Error("Missing Stage choice");
    expect(choice.candidates.map((c) => c.ref.id)).toEqual([stage]);
    south.choosePlay(stage);
    expect(south.view().players.south.stage?.instanceId).toBe(stage);
    expect(south.view().players.south.activeDon).toBe(2);
    expect(
      south.expectFailure({
        type: "activateEffect",
        sourceInstanceId: south.leader(),
        trigger: "activateMain",
      }).reason,
    ).toBe("This effect has already been used this turn.");
  });
  test("declining keeps the DON!! and the Stage in hand", () => {
    const south = OnePieceTestEngine.create({
      leaderCardId: "OP18-021",
      hand: ["OP05-040"],
      activeDon: 2,
    }).asSouth();
    south.activateMain(south.leader());
    south.declineOptional();
    expect(south.view().players.south.activeDon).toBe(2);
    expect(south.view().players.south.handCount).toBe(1);
    expect(south.view().players.south.stage).toBeNull();
  });
});
