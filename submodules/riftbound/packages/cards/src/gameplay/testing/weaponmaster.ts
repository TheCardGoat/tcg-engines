import { expect } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, might, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { PlayerId } from "../../../../engine/src/index.ts";
export const fields = ["ogn-278-298", "ogn-280-298"];
export const runes = testRunes;
export const resources = () => runeBoard(10);
export function settle(game: RiftboundTestEngine) {
  game.settle({ triggerOrder: "listed", maxActions: 100 });
}
export function fund(game: RiftboundTestEngine, cardId: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(cardId).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
}
export function play(game: RiftboundTestEngine, cardId: string) {
  fund(game, cardId);
  game.playerOne.play(game.id("p1", cardId, "hand"));
}
export function chooseGear(game: RiftboundTestEngine, gear: string) {
  game.playerOne.chooseTargets([[gear]]);
  settle(game);
  expect(game.state.prompt?.type).toBe("equipPayment");
}
export function payEquip(game: RiftboundTestEngine, costs?: string[][]) {
  game.act("p1", { type: "payEquip", pay: true, ability: 0, costs });
  settle(game);
}

/** Play a Weaponmaster and attach equipment through its discounted trigger. */
export function expectWeaponmaster(cardId: string) {
  const game = new RiftboundTestEngine(
    { p1: { hand: [cardId], board: [...resources(), { cardId: "sfd-095-221" }] } },
    fields,
  );
  play(game, cardId);
  const unit = game.id("p1", cardId, "board"),
    gear = game.id("p1", "sfd-095-221", "board");
  const before = might(game.state, game.state.cards[unit]);
  chooseGear(game, gear);
  payEquip(game);
  expect(game.state.cards[gear].attachedTo?.id).toBe(unit);
  expect(might(game.state, game.state.cards[unit])).toBe(before + 2);
}
