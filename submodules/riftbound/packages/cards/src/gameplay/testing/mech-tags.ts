import { expect } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { PlayerId } from "../../../../engine/src/index.ts";
export const fields = ["ogn-278-298", "ogn-280-298"];
export const plate = "sfd-073-221";
export const runes = testRunes;
export const resources = () => runeBoard(12);
export function settle(game: RiftboundTestEngine) {
  game.settle({ triggerOrder: "listed", maxActions: 100 });
}
export function fund(game: RiftboundTestEngine, cardId: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(cardId).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
}
export function play(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  fund(game, cardId, player);
  game.asPlayer(player).play(game.id(player, cardId, "hand"), { targets });
  settle(game);
}
export function equip(game: RiftboundTestEngine, gear: string, unit: string) {
  game.power("p1", runes.mind);
  game.playerOne.activate(gear, 0, { targets: [[unit]] });
  settle(game);
}
export function detach(game: RiftboundTestEngine, gear: string, unit: string) {
  play(game, "sfd-011-221", [[unit], [gear]]);
  game.playerOne.chooseOption(1);
  settle(game);
}
export function keepPrediction(game: RiftboundTestEngine) {
  expect(game.state.prompt).toMatchObject({ type: "cards", reason: "predict" });
  game.playerOne.chooseCards([]);
  settle(game);
}
