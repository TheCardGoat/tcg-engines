import { expect } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, might, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
export const ezreal = "sfd-082-221",
  fiora = "sfd-110-221",
  yone = "sfd-116-221",
  sivir = "sfd-120-221";
export const unit = "ogn-219-298",
  small = "ogn-044-298",
  big = "ogn-088-298",
  retreat = "ogn-104-298",
  flash = "ogs-011-024",
  discipline = "ogn-058-298";
export const runes = testRunes;
export function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () => runeBoard(12);
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-278-298"],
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
) {
  if (game.state.priority !== player) game.pass();
  fund(game, id, player);
  game.asPlayer(player).play(game.id(player, id, "hand"), { targets });
  settle(game);
}
export function attack(game: RiftboundTestEngine, ids: string[]) {
  game.playerOne.move(ids, "battlefield:0");
  settle(game);
}
export function choose(game: RiftboundTestEngine, target: string, player: PlayerId = "p1") {
  expect(game.state.prompt?.type).toBe("targets");
  game.asPlayer(player).chooseTargets([[target]]);
}
export function damage(game: RiftboundTestEngine) {
  for (let i = 0; i < 2; i++) {
    const p = game.state.prompt;
    if (p?.type === "damage") game.asPlayer(p.player).assignDamage(p.targets);
  }
  settle(game);
}
export function fight(game: RiftboundTestEngine) {
  game.pass();
  game.pass();
  damage(game);
}
export function strength(game: RiftboundTestEngine, id: string) {
  return might(game.state, game.state.cards[id]);
}
