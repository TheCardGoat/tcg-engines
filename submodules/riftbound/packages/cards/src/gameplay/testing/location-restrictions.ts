import { expect } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
export const rockfall = "sfd-216-221",
  grim = "sfd-015-221",
  rengar = "sfd-025-221",
  reckoner = "sfd-014-221";
export const unit = "ogn-219-298",
  small = "ogn-044-298",
  big = "ogn-088-298",
  help = "sfd-111-221";
export const runes = testRunes;
export const resources = () => runeBoard(12);
export function setup(
  p1: PlayerFixture = {},
  p2: PlayerFixture = {},
  fields = ["ogn-278-298", "ogn-280-298"],
) {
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
export function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p1", discount = 0) {
  const cost = getGameplayCard(id).cost;
  game.energy(player, Math.max(0, cost.energy - discount));
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
}
export function start(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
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
export function close(game: RiftboundTestEngine) {
  settle(game);
  for (let i = 0; i < 20 && game.state.showdown; i++) {
    expect(game.state.prompt).toBeUndefined();
    game.pass();
    settle(game);
  }
  expect(game.state.showdown).toBeUndefined();
}
export function conquer(game: RiftboundTestEngine, id: string) {
  game.playerOne.move([id], "battlefield:0");
  close(game);
}
export function selected(game: RiftboundTestEngine, id: string) {
  expect(game.state.prompt?.type).toBe("selectCards");
  game.playerOne.chooseCards([id]);
  settle(game);
  expect(game.state.prompt?.type).toBe("finalizePlay");
}
