import { expect } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, might, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
export const prize = "sfd-075-221",
  explorer = "sfd-100-221",
  dragon = "sfd-101-221";
export const unit = "ogn-219-298",
  heart = "sfd-052-221",
  gold = "sfd-t03",
  sword = "sfd-095-221";
export const hunter = "ogn-150-298",
  albus = "ogn-230-298",
  lee = "ogn-078-298";
export const runes = testRunes;
export function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () => runeBoard(12);
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-295-298"],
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
  settle(game);
}
export function power(game: RiftboundTestEngine, id = game.id("p1", prize, "board")) {
  return might(game.state, game.state.cards[id]);
}
export function select(game: RiftboundTestEngine, targets: string[][]) {
  expect(game.state.prompt?.type).toBe("targets");
  game.playerOne.chooseTargets(targets);
  settle(game);
}
export function drawCount(game: RiftboundTestEngine, player: PlayerId = "p1") {
  return game.state.events.filter((e) => e.type === "draw" && e.player === player).length;
}
