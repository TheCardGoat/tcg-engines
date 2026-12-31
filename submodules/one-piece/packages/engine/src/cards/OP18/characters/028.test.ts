import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-028 Chimney", () => {
  test("rests one chosen Gonbe and Chimney to let Luffy attack again", () => {
    const south = OnePieceTestEngine.create({
      leaderCardId: "OP18-022",
      character: ["OP18-028", "OP18-025", "OP18-025", "OP18-035"],
    }).asSouth();
    south.attack(south.leader(), south.opponentLeader());
    south.activateMain("OP18-028");
    south.acceptOptional();
    const cost = south.pendingDecision("effectCostRestCards").steps[0];
    if (cost?.kind !== "payCost") throw new Error("Missing Gonbe payment");
    expect(cost.candidates.map((c) => c.ref.id)).toEqual(
      south
        .view()
        .players.south.characters.slice(1, 3)
        .map((c) => c?.instanceId),
    );
    south.restCards(cost.candidates[1]!.ref.id);
    expect(
      south
        .view()
        .players.south.characters.slice(0, 4)
        .map((c) => c?.rested),
    ).toEqual([true, false, true, false]);
    expect(south.view().players.south.leader.rested).toBe(false);
    south.attack(south.leader(), south.opponentLeader());
    expect(south.view().players.north.lifeCount).toBe(2);
  });
  test("an already rested Gonbe cannot pay the cost", () => {
    const south = OnePieceTestEngine.create({
      character: ["OP18-028", { cardId: "OP18-025", rested: true }, "OP18-035"],
    }).asSouth();
    expect(
      south.expectFailure({
        type: "activateEffect",
        sourceInstanceId: south.findOnField("OP18-028"),
        trigger: "activateMain",
      }).reason,
    ).toBe("The activation costs cannot be paid.");
    expect(south.view().players.south.characters[0]?.rested).toBe(false);
  });
  test("resting both cards does not set a differently named Leader active", () => {
    const south = OnePieceTestEngine.create({
      leaderCardId: "OP18-021",
      character: ["OP18-028", "OP18-025"],
    }).asSouth();
    south.attack(south.leader(), south.opponentLeader());
    south.activateMain("OP18-028");
    south.acceptOptional();
    expect(
      south
        .view()
        .players.south.characters.slice(0, 2)
        .map((c) => c?.rested),
    ).toEqual([true, true]);
    expect(south.view().players.south.leader.rested).toBe(true);
  });
  test("declining keeps both Characters active and the Leader rested", () => {
    const south = OnePieceTestEngine.create({ character: ["OP18-028", "OP18-025"] }).asSouth();
    south.attack(south.leader(), south.opponentLeader());
    south.activateMain("OP18-028");
    south.declineOptional();
    expect(
      south
        .view()
        .players.south.characters.slice(0, 2)
        .map((c) => c?.rested),
    ).toEqual([false, false]);
    expect(south.view().players.south.leader.rested).toBe(true);
  });
});
