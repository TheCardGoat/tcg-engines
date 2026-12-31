import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { expectDeflectPayment } from "../testing/keywords.ts";
import { expectGankingMovement } from "../testing/ganking.ts";
import { fields, resources, settle } from "../testing/triggers.ts";
describe("Commander Ledros", () => {
  it("moves between battlefields with Ganking", () => expectGankingMovement("ogn-231-298"));
  it("requires Deflect payment when chosen by an opposing spell", () =>
    expectDeflectPayment("ogn-231-298"));
  it("can kill friendly units to reduce the Power needed to play him", () => {
    const card = "ogn-231-298",
      unit = "ogn-219-298";
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [card],
          board: [...resources(), ...Array.from({ length: 4 }, () => ({ cardId: unit }))],
        },
      },
      fields,
    );
    const ledros = game.id("p1", card),
      victims = game.ids("p1", unit, "board");
    game.energy("p1", 6);
    game.playerOne.expectFailure({ type: "play", card: ledros, costs: [victims.slice(0, 3)] });
    game.playerOne.play(ledros, { costs: [victims] });
    settle(game);
    expect(victims.every((id) => game.state.cards[id].zone === "trash")).toBe(true);
    expect(game.state.cards[ledros].zone).toBe("board");
  });
});
