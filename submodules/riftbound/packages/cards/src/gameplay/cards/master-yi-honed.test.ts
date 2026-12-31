import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { expectGankingMovement } from "../testing/ganking.ts";

const yi = "ogs-009-024";
const rune = "ogn-126-298";

describe("Master Yi, Honed", () => {
  it("enters ready when played", () => {
    const game = new RiftboundTestEngine({
      p1: { hand: [yi], board: Array.from({ length: 8 }, () => ({ cardId: rune })) },
    });
    game.energy("p1", 7);
    game.power("p1", rune);
    game.playerOne.play(game.id("p1", yi, "hand"));
    game.resolveChain();
    expect(game.state.cards[game.id("p1", yi, "board")].ready).toBe(true);
  });
  it("moves between battlefields using Ganking", () => {
    expectGankingMovement(yi);
  });
});
