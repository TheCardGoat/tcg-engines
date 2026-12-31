import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, might, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
export const irelia = "sfd-057-221",
  jae = "sfd-142-221",
  wheel = "sfd-144-221",
  dancer = "sfd-195-221",
  explorer = "sfd-199-221";
export const unit = "ogn-219-298",
  mech = "ogn-088-298",
  heart = "sfd-052-221",
  stun = "ogn-050-298",
  touch = "sfd-066-221";
export const runes = testRunes;
export function setup(
  p1: PlayerFixture = {},
  p2: PlayerFixture = {},
  fields = ["ogn-278-298", "ogn-295-298"],
) {
  const resources = () => runeBoard(12);
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    fields,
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
export function cast(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  fund(game, cardId, player);
  game.asPlayer(player).play(game.id(player, cardId, "hand"), { targets });
}
export function strength(game: RiftboundTestEngine, id = game.id("p1", irelia, "board")) {
  return might(game.state, game.state.cards[id]);
}
export function count(game: RiftboundTestEngine, player: PlayerId = "p1") {
  return game.state.players[player].enemyTargetsThisTurn ?? 0;
}
export function drawCount(game: RiftboundTestEngine, player: PlayerId = "p1") {
  return game.state.events.filter((e) => e.type === "draw" && e.player === player).length;
}
