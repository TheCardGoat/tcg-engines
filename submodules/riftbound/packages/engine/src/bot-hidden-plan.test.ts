import { expect, it } from "vitest";
import { createRiftboundExpert } from "./bot.ts";
import { RiftboundTestEngine } from "./test-engine.ts";

it("conceals Pyke and draws from Evelynn when he enters from Hidden on her next turn", () => {
  const pyke = "unl-145-219";
  const rune = "ogn-042-298";
  const unit = "ogn-219-298";
  const game = new RiftboundTestEngine({
    p1: {
      legend: "rad-153-167",
      hand: [pyke],
      deck: [unit, unit, unit, unit],
      board: [
        { cardId: unit, location: "battlefield:0", ready: false },
        { cardId: rune, ready: false },
        { cardId: rune },
        { cardId: rune },
      ],
    },
    p2: { deck: [unit, unit] },
  });
  const card = game.id("p1", pyke, "hand");
  const expert = createRiftboundExpert({ maxNodes: 40 });
  const decide = () => {
    const decision = expert(game.state);
    expect(decision.nodes).toBeLessThanOrEqual(40);
    game.act("p1", decision.action);
    return decision;
  };
  // Start with an existing native journal so its exact continuation can be checked.
  const readyRune = game.ids("p1", rune, "board").find((id) => game.card(id).ready)!;
  game.playerOne.act({ type: "rune", mode: "energy", card: readyRune });
  expect(decide().action).toMatchObject({ type: "rune", mode: "power" });
  expect(decide()).toMatchObject({
    continuation: true,
    nodes: 1,
    action: { type: "hide", card, location: "battlefield:0" },
  });
  expect(game.card(card).zone).toBe("hidden");
  game.playerOne.endTurn();
  game.settle();
  game.playerTwo.endTurn();
  game.settle();
  const hand = game.playerOne.state.hand.length;
  expect(decide().action).toMatchObject({ type: "play", card });
  game.settle({ triggerOrder: "listed" });
  expect(game.card(card)).toMatchObject({ zone: "board", location: "battlefield:0" });
  expect(game.playerOne.state.hand).toHaveLength(hand + 1);
});
