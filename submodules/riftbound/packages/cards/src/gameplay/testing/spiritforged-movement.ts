import { expect } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, might, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId, Location } from "../../../../engine/src/index.ts";
export const janna = "sfd-053-221",
  porter = "sfd-125-221",
  pup = "sfd-126-221",
  fan = "sfd-128-221",
  squad = "sfd-137-221",
  corina = "sfd-179-221";
export const unit = "ogn-219-298",
  small = "ogn-044-298",
  recruit = "ogn-271-298",
  flash = "ogs-011-024",
  retreat = "ogn-104-298";
export const runes = testRunes;
export function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}, field = "ogn-278-298") {
  const resources = () => runeBoard(12);
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    [field, "ogn-278-298"],
  );
}
export function settle(game: RiftboundTestEngine) {
  game.settle({ triggerOrder: "listed", maxActions: 100 });
}
export function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const c = getGameplayCard(id).cost;
  game.energy(player, c.energy);
  if (c.power) game.power(player, runes[c.domains[0]], c.power);
}
export function cast(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
  location?: Location,
) {
  if (game.state.priority !== player) game.pass();
  fund(game, id, player);
  game.asPlayer(player).play(game.id(player, id, "hand"), { targets, location });
  settle(game);
}
export function move(
  game: RiftboundTestEngine,
  id: string,
  destination: Location = "battlefield:0",
  player: PlayerId = "p1",
) {
  game.asPlayer(player).move([id], destination);
  settle(game);
}
export function choose(
  game: RiftboundTestEngine,
  targets: string[][],
  player: PlayerId = "p1",
  costs?: string[][],
) {
  expect(game.state.prompt?.type).toBe("targets");
  game.asPlayer(player).chooseTargets(targets, { payCost: true, costs });
}
export function conquer(game: RiftboundTestEngine) {
  game.pass();
  game.pass();
  settle(game);
}
export function strength(game: RiftboundTestEngine, id: string) {
  return might(game.state, game.state.cards[id]);
}
