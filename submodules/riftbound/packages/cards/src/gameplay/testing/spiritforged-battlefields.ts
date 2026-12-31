import { expect } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId, Location } from "../../../../engine/src/index.ts";
export const card = (n: number) => `sfd-${String(n).padStart(3, "0")}-221`;
export const unit = "ogn-219-298",
  big = "ogn-088-298",
  spell = "ogn-058-298",
  gear = "sfd-095-221";
export const runes = testRunes;
export const resources = () => runeBoard(10);
export function setup(field: number, p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    [card(field), "ogn-278-298"],
  );
}
export function settle(game: RiftboundTestEngine) {
  game.settle({ triggerOrder: "listed", maxActions: 100 });
}
export function conquer(
  game: RiftboundTestEngine,
  player: PlayerId = "p1",
  ids = [game.id(player, unit)],
  location: Location = "battlefield:0",
) {
  game.asPlayer(player).move(ids, location);
  game.pass();
  game.pass();
}
export function play(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][],
  player: PlayerId = "p1",
) {
  const cost = getGameplayCard(id).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
  game.asPlayer(player).play(game.id(player, id, "hand"), { targets });
  settle(game);
}
export function nextTurn(game: RiftboundTestEngine) {
  game.asPlayer(game.state.turnPlayer).endTurn();
  settle(game);
}
export function accept(game: RiftboundTestEngine, targets: string[][] = []) {
  expect(game.state.prompt?.type).toBe("targets");
  game.asPlayer(game.state.prompt!.player).chooseTargets(targets, { payCost: true });
}
export const events = (game: RiftboundTestEngine, type: string) =>
  game.state.events.filter((e) => e.type === type);
