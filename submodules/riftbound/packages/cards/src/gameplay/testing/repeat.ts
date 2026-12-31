import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { PlayerId } from "../../../../engine/src/index.ts";
export const fields = ["ogn-278-298", "ogn-280-298"];
export const runes = testRunes;
export const resources = () => runeBoard(10);
export function settle(game: RiftboundTestEngine) {
  game.settle({ triggerOrder: "listed", maxActions: 100 });
}
export function fund(
  game: RiftboundTestEngine,
  cardId: string,
  repeated = false,
  player: PlayerId = "p1",
) {
  const card = getGameplayCard(cardId),
    cost = card.cost,
    extra = repeated ? card.behavior?.repeat?.[0].cost : undefined;
  game.energy(player, cost.energy + (extra?.energy ?? 0));
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
  if (extra?.power) game.power(player, runes[extra.domains[0] ?? "body"], extra.power);
}
export function portal(game: RiftboundTestEngine, id: string) {
  game.power("p1", runes.mind);
  game.playerOne.activate(id, 0);
  settle(game);
}
