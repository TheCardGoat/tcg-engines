import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { PlayerId } from "../../../../engine/src/index.ts";
export const fields = ["ogn-278-298", "ogn-280-298"];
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
export function equip(
  game: RiftboundTestEngine,
  gear: string,
  unit: string,
  player: PlayerId = "p1",
) {
  const cost = getGameplayCard(game.state.cards[gear].cardId).behavior!.activated![0].cost!;
  game.energy(player, cost.energy);
  game.power(player, runes[cost.domains[0]], cost.power);
  game.asPlayer(player).activate(gear, 0, { targets: [[unit]] });
  settle(game);
}
export function conquer(game: RiftboundTestEngine, unit: string) {
  game.playerOne.move([unit], "battlefield:0");
  settle(game);
  game.pass();
  game.pass();
  settle(game);
}
export function basic(gearId: string, hand: string[] = [], unitId = "ogn-219-298") {
  const game = new RiftboundTestEngine(
    { p1: { hand, board: [...resources(), { cardId: gearId }, { cardId: unitId }] } },
    fields,
  );
  const unit = game.id("p1", unitId, "board"),
    gear = game.id("p1", gearId);
  equip(game, gear, unit);
  return { game, unit, gear };
}
