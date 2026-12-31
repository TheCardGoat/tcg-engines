import { expect } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId, Location } from "../../../../engine/src/index.ts";
export const card = (n: number) => `sfd-${String(n).padStart(3, "0")}-221`;
export const unit = "ogn-219-298",
  small = "ogn-044-298",
  big = "ogn-088-298",
  gear = "sfd-095-221",
  gold = "sfd-t03";
export const runes = testRunes;
export const resources = () => runeBoard(12);
export function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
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
export function playUnit(
  game: RiftboundTestEngine,
  n: number,
  additional = false,
  location: Location = "p1:base",
) {
  const id = game.id("p1", card(n), "hand");
  fund(game, card(n));
  if (additional) {
    const extra = getGameplayCard(card(n)).behavior!.additionalCost!;
    game.energy("p1", extra.energy ?? 0);
    if (extra.power) game.power("p1", runes[getGameplayCard(card(n)).domains[0]], extra.power);
  }
  game.playerOne.play(id, { payAdditional: additional, location });
  settle(game);
  return id;
}
export function choose(game: RiftboundTestEngine, targets: string[][]) {
  expect(game.state.prompt?.type).toBe("targets");
  game.asPlayer(game.state.prompt!.player).chooseTargets(targets);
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
