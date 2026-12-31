import { expect } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import type { Domain } from "@tcg/riftbound-types";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import type { PlayerId } from "../../../../engine/src/index.ts";
export const fields = ["ogn-280-298", "ogn-297-298"];
export const runeIds: Record<Domain, string> = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
export const resources = () =>
  Object.values(runeIds).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
export function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(id).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runeIds[cost.domains[0]], cost.power);
}
export function play(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  fund(game, id, player);
  game.asPlayer(player).play(game.id(player, id, "hand"), { targets });
}
export function settle(game: RiftboundTestEngine) {
  game.settle({ triggerOrder: "listed", maxActions: 100 });
}

export function hook(hand: string[] = [], deck = ["ogn-049-298", "ogn-088-298", "ogn-095-298"]) {
  const game = new RiftboundTestEngine(
    {
      p1: {
        hand,
        board: [...resources(), { cardId: "ogn-242-298" }, { cardId: "ogn-219-298" }],
        deck,
      },
    },
    fields,
  );
  const victim = game.id("p1", "ogn-219-298", "board"),
    gear = game.id("p1", "ogn-242-298"),
    original = game.state.players.p1.deck;
  game.energy("p1", 1);
  game.power("p1", runeIds.order);
  game.playerOne.activate(gear, 0, { targets: [[victim]] });
  expect(game.state.cards[gear].ready).toBe(false);
  expect(game.state.players.p1.energy).toBe(0);
  expect(game.state.players.p1.power.order).toBe(0);
  return { game, victim, original };
}
