import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { expectAccelerate } from "../testing/keywords.ts";
import { fields, settle } from "../testing/triggers.ts";
describe("Red Brambleback", () => {
  it("may pay Accelerate to enter ready", () =>
    expectAccelerate("unl-029-219", 4, "ogn-007-298", 1));
  it("repeats friendly conquer effects here and buffs a friendly unit", () => {
    const card = "unl-029-219",
      gromp = "unl-100-219";
    const game = new RiftboundTestEngine(
      { p1: { board: [{ cardId: card }, { cardId: gromp }] } },
      fields,
    );
    const bramble = game.id("p1", card),
      ally = game.id("p1", gromp);
    game.playerOne.move([bramble, ally], "battlefield:0");
    game.pass();
    game.pass();
    settle(game);
    let selections = 0;
    for (let i = 0; i < 20 && (game.state.prompt || game.state.chain.length); i++) {
      const prompt = game.state.prompt;
      if (prompt?.type === "targets") {
        game.asPlayer(prompt.player).chooseTargets([[selections++ ? ally : bramble]]);
      } else if (prompt?.type === "orderTriggers")
        game.asPlayer(prompt.player).orderTriggers(prompt.ids);
      else if (!prompt) game.pass();
      else throw new Error(`Unexpected ${prompt.type}`);
    }
    expect(selections).toBe(2);
    expect(game.state.cards[bramble].buff).toBe(1);
    expect(game.state.cards[ally].buff).toBe(1);
    expect(game.state.players.p1.xp).toBe(6);
  });
});
