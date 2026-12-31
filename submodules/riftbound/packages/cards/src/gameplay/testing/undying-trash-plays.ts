import { expect } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
export const legion = "unl-025-219",
  loyalty = "unl-168-219",
  poro = "ogn-013-298",
  discipline = "ogn-058-298",
  unit = "ogn-219-298",
  small = "ogn-044-298",
  big = "ogn-088-298";
export const runes = testRunes;
export const resources = () => runeBoard(8);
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

export function fundLegion(game: RiftboundTestEngine) {
  game.energy("p1", 3);
  game.power("p1", runes.fury);
}
export function resurrect(game: RiftboundTestEngine, card: string, accelerate = false) {
  expect(game.state.prompt?.type).toBe("finalizePlay");
  game.playerOne.play(card, { accelerate });
  settle(game);
}
