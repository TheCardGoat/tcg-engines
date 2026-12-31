import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { expectGankingMovement } from "../testing/ganking.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Revna the Lorekeeper", () => {
  it("moves between battlefields with Ganking", () => expectGankingMovement("unl-005-219"));
  it("readies when her controller plays a spell spending four or more Energy", () => {
    const card = "unl-005-219",
      spell = "ogs-022-024",
      enemy = "ogn-088-298";
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [spell], board: [...resources(), { cardId: card, ready: false }] },
        p2: { board: [{ cardId: enemy }] },
      },
      fields,
    );
    const revna = game.id("p1", card);
    play(game, spell, [[game.id("p2", enemy)]]);
    settle(game);
    expect(game.state.cards[revna].ready).toBe(true);
  });
});
