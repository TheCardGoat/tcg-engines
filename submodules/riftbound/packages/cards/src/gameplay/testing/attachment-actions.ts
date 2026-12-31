import { expect } from "vitest";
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
export function equip(game: RiftboundTestEngine, cardId: string, unit: string) {
  const cost = getGameplayCard(cardId).behavior!.activated![0].cost!;
  game.energy("p1", cost.energy);
  game.power("p1", runes[cost.domains[0]], cost.power);
  game.playerOne.activate(game.id("p1", cardId), 0, { targets: [[unit]] });
  settle(game);
}
export function decline(game: RiftboundTestEngine) {
  expect(game.state.prompt?.type).toBe("targets");
  game.playerOne.chooseTargets([], { payCost: false });
  settle(game);
}
export function shot(
  game: RiftboundTestEngine,
  unit: string,
  gear: string,
  option: number,
  player: PlayerId = "p1",
) {
  play(game, "sfd-011-221", [[unit], [gear]], player);
  expect(game.state.prompt?.type).toBe("choice");
  game.asPlayer(player).chooseOption(option);
  settle(game);
}
