import { expect } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { PlayerId, Location } from "../../../../engine/src/index.ts";
export const fields = ["ogn-278-298", "ogn-280-298"];
export const mech = "token:mech",
  soldier = "token:sand-soldier";
export const runes = testRunes;
export const resources = () => runeBoard(8);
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
export function expectTokens(
  game: RiftboundTestEngine,
  cardId: string,
  count: number,
  player: PlayerId = "p1",
  location: Location = `${player}:base`,
) {
  const ids = game.ids(player, cardId, "board");
  expect(ids).toHaveLength(count);
  for (const id of ids) {
    expect(game.state.cards[id]).toMatchObject({
      owner: player,
      controller: player,
      ready: false,
      location,
    });
    expect(game.state.events).toContainEqual(
      expect.objectContaining({ type: "played", card: id, location }),
    );
  }
  return ids;
}
