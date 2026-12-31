import { expect } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { PlayerId, PlayerFixture } from "../../../../engine/src/index.ts";
export const swap = "sfd-145-221",
  protect = "sfd-194-221",
  hit = "ogn-005-298",
  flurry = "ogn-133-298",
  spirit = "ogn-145-298";
export const big = "ogn-088-298",
  small = "ogn-044-298",
  unit = "ogn-219-298",
  blade = "sfd-095-221";
export const runes = testRunes;
export const resources = () => runeBoard(12);
export function setup(p1: PlayerFixture, p2: PlayerFixture = {}) {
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
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(id).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
}
export function start(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  fund(game, id, player);
  game.asPlayer(player).play(game.id(player, id, "hand"), { targets });
}
export function cast(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  start(game, id, targets, player);
  settle(game);
}
export function choose(game: RiftboundTestEngine, index = 0) {
  const prompt = game.state.prompt;
  if (prompt?.type !== "damageReplacement") throw new Error("Expected damage replacement");
  game.asPlayer(prompt.player).chooseDamageReplacement(prompt.options[index].id);
  settle(game);
}
export function closeCombat(game: RiftboundTestEngine) {
  settle(game);
  game.pass();
  game.pass();
  expect(game.state.prompt?.type).toBe("damage");
}
