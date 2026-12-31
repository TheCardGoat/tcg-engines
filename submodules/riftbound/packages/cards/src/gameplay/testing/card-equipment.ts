import { expect } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
import { fields, resources, equip, fund } from "./equipment-keywords.ts";

export function expectEquipment(card: string, bonus: number): void {
  const unit = "ogn-219-298";
  const game = new RiftboundTestEngine(
    { p1: { board: [...resources(), { cardId: card }, { cardId: unit }] } },
    fields,
  );
  const gear = game.id("p1", card, "board"),
    target = game.id("p1", unit, "board"),
    before = might(game.state, game.state.cards[target]);
  equip(game, gear, target);
  expect(might(game.state, game.state.cards[target])).toBe(before + bonus);
  game.playerOne.move([target], "battlefield:0");
  expect(game.state.cards[gear].location).toBe("battlefield:0");
}
export function expectQuickDraw(card: string, bonus: number): void {
  const unit = "ogn-219-298",
    enemy = "ogn-088-298";
  const game = new RiftboundTestEngine(
    {
      p1: { hand: [card], board: [...resources(), { cardId: unit, location: "battlefield:0" }] },
      p2: { board: [{ cardId: enemy }] },
    },
    fields,
  );
  const target = game.id("p1", unit, "board"),
    before = might(game.state, game.state.cards[target]);
  game.playerOne.endTurn();
  game.playerTwo.move([game.id("p2", enemy)], "battlefield:0");
  game.pass();
  fund(game, card);
  game.playerOne.play(game.id("p1", card, "hand"));
  game.playerOne.chooseTargets([[target]]);
  game.resolveChain();
  expect(might(game.state, game.state.cards[target])).toBe(before + bonus);
}
