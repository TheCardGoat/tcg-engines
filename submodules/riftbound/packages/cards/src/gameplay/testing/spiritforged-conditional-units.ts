import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId, Location } from "../../../../engine/src/index.ts";
export const card = (n: number) => `sfd-${String(n).padStart(3, "0")}-221`;
export const unit = "ogn-219-298",
  small = "ogn-044-298",
  big = "ogn-088-298",
  gold = "sfd-t03";
export const runes = testRunes;
export const resources = () => runeBoard(20);
export function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-280-298"],
  );
}
export function settle(game: RiftboundTestEngine) {
  game.settle({ triggerOrder: "listed", maxActions: 100 });
}
export function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(id).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
}
export function play(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  location: Location = "p1:base",
) {
  fund(game, id);
  const instance = game.id("p1", id, "hand");
  game.playerOne.play(instance, { targets, location });
  settle(game);
  return instance;
}
