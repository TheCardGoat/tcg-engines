import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import type { Domain, Keyword } from "@tcg/riftbound-types";
import {
  RiftboundTestEngine,
  keyword,
  might,
  testRunes,
  runeBoard,
} from "../../../../engine/src/index.ts";
import type { PlayerId } from "../../../../engine/src/index.ts";
export const fields = ["ogn-280-298", "ogn-278-298"];
export const runes = testRunes;
export const resources = () => runeBoard(12);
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
  game.resolveChain();
}
export function equip(
  game: RiftboundTestEngine,
  gear: string,
  unit: string,
  player: PlayerId = "p1",
) {
  const card = getGameplayCard(game.state.cards[gear].cardId);
  game.power(player, runes[card.behavior!.activated![0].cost!.domains[0]]);
  game.asPlayer(player).activate(gear, 0, { targets: [[unit]] });
  game.resolveChain();
}
export function strength(game: RiftboundTestEngine, unit: string) {
  return might(game.state, game.state.cards[unit]);
}
export function count(game: RiftboundTestEngine, unit: string, name: Keyword) {
  return keyword(game.state, game.state.cards[unit], name);
}
export const grants: [string, Keyword, number][] = [
  ["sfd-009-221", "assault", 2],
  ["sfd-033-221", "tank", 1],
  ["sfd-064-221", "shield", 2],
  ["sfd-102-221", "deflect", 1],
  ["sfd-133-221", "ganking", 1],
];
