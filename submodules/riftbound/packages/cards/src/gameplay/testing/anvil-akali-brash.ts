import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
export const anvil = "rad-012-167",
  akali = "rad-015-167",
  unit = "ogn-219-298",
  ride = "ogn-173-298",
  retreat = "ogn-104-298";
export const runes = testRunes;
export function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () => runeBoard(16);
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}
export function settle(g: RiftboundTestEngine) {
  g.settle({ triggerOrder: "listed", maxActions: 100 });
}
export function fund(g: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(id).cost;
  g.energy(player, cost.energy);
  if (cost.power) g.power(player, runes[cost.domains[0] ?? "fury"], cost.power);
}
export function cast(
  g: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  destinations: ("battlefield:0" | "battlefield:1" | "p1:base")[] = [],
  player: PlayerId = "p1",
) {
  const card = g.id(player, id, "hand");
  fund(g, id, player);
  g.asPlayer(player).play(card, { targets, destinations });
  settle(g);
  return card;
}
export function end(g: RiftboundTestEngine) {
  g.asPlayer(g.state.turnPlayer).endTurn();
  settle(g);
}
