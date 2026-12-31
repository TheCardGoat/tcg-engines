import { expect } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
export const help = "sfd-111-221",
  shift = "sfd-200-221",
  unit = "ogn-219-298",
  small = "ogn-044-298",
  big = "ogn-088-298";
export const runes = testRunes;
export const resources = () => runeBoard(10);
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
export function start(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(id).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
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
export function select(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  expect(game.state.prompt?.type).toBe("selectCards");
  game.asPlayer(player).chooseCards([id]);
  settle(game);
}
export function hide(game: RiftboundTestEngine) {
  const spell = game.id("p1", help);
  game.power("p1", runes.calm);
  game.playerOne.hide(spell, "battlefield:0");
  game.playerOne.endTurn();
  settle(game);
  game.playerTwo.endTurn();
  settle(game);
  return spell;
}
