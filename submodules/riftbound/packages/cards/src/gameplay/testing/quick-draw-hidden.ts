import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, testRunes, runeBoard } from "../../../../engine/src/index.ts";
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
export function play(game: RiftboundTestEngine, cardId: string, targets: string[][] = []) {
  fund(game, cardId);
  game.playerOne.play(game.id("p1", cardId, "hand"), { targets });
}
export function choose(game: RiftboundTestEngine, unit: string) {
  game.playerOne.chooseTargets([[unit]]);
  settle(game);
}
export function turnCycle(game: RiftboundTestEngine) {
  game.playerOne.endTurn();
  settle(game);
  game.playerTwo.endTurn();
  settle(game);
}
export function hiddenPlay(game: RiftboundTestEngine, cardId: string) {
  const card = game.id("p1", cardId, "hand");
  game.power("p1", runes.fury);
  game.playerOne.hide(card, "battlefield:0");
  turnCycle(game);
  game.playerOne.play(card);
  return card;
}
