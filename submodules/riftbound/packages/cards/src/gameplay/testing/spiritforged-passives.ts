import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, keyword } from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
export const mastermind = "sfd-088-221",
  monument = "sfd-104-221",
  industrialist = "sfd-171-221";
export const unit = "ogn-219-298",
  recruit = "ogn-271-298",
  gold = "sfd-t03";
export const refuge = "ogn-063-298",
  forge = "ogn-212-298",
  golem = "sfd-174-221";
export const runes = {
  fury: "ogn-007-298",
  chaos: "ogn-166-298",
  mind: "ogn-089-298",
  order: "ogn-214-298",
  calm: "ogn-042-298",
  body: "ogn-126-298",
};
export function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}, field = "ogn-278-298") {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    [field, "ogn-295-298"],
  );
}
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
export function deflect(game: RiftboundTestEngine, id: string) {
  return keyword(game.state, game.state.cards[id], "deflect");
}
export function scoreAction(game: RiftboundTestEngine) {
  return { type: "activate" as const, card: game.id("p1", mastermind), ability: 1 };
}
export function scoreCost(game: RiftboundTestEngine) {
  game.energy("p1", 4);
  game.power("p1", runes.mind, 4);
}
