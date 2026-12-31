import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { expectDeflectPayment } from "../testing/keywords.ts";
import { expectGankingMovement } from "../testing/ganking.ts";
import { fields } from "../testing/triggers.ts";
describe("Jhin, Murderous Artist", () => {
  it("requires Deflect payment", () => expectDeflectPayment("unl-022-219"));
  it("can move between battlefields", () => expectGankingMovement("unl-022-219"));
  it("adds Energy and universal Power when moving", () => {
    const card = "unl-022-219",
      game = new RiftboundTestEngine({ p1: { board: [{ cardId: card }] } }, fields);
    game.playerOne.move([game.id("p1", card)], "battlefield:0");
    expect(game.state.players.p1.energy).toBe(1);
    expect(game.state.players.p1.power.universal).toBe(1);
  });
});
