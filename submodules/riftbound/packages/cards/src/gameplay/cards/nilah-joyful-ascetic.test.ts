import { expectGankingMovement } from "../testing/ganking.ts";
import { expectAccelerate } from "../testing/keywords.ts";
import { describe, expect, it } from "vitest";

import { nilah, setup, conquer } from "../testing/xp-level.ts";

describe("Nilah gains one", () => {
  it("Nilah gains one XP on movement", () => {
    const game = setup({ board: [{ cardId: nilah }] });
    conquer(game, nilah);
    expect(game.state.players.p1.xp).toBe(1);
  });
  it("moves between battlefields", () => expectGankingMovement("unl-115-219"));
  it("can pay Accelerate to enter ready", () =>
    expectAccelerate("unl-115-219", 3, "ogn-126-298", 1));
});
