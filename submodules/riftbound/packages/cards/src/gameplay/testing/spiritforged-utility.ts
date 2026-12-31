import { expect } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
export const card = (n: number) => `sfd-${String(n).padStart(3, "0")}-221`;
export const unit = "ogn-219-298",
  legend = "ogn-247-298",
  recruit = "ogn-271-298";
export const runes = testRunes;
export const resources = () => runeBoard(12);
export function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}, field = "ogn-278-298") {
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    [field, "ogn-280-298"],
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
export function play(game: RiftboundTestEngine, id: string, targets: string[][] = []) {
  fund(game, id);
  game.playerOne.play(game.id("p1", id, "hand"), { targets });
  settle(game);
}
export function accept(game: RiftboundTestEngine) {
  expect(game.state.prompt?.type).toBe("targets");
  game.asPlayer(game.state.prompt!.player).chooseTargets([], { payCost: true });
  settle(game);
}
export function conquer(game: RiftboundTestEngine) {
  game.playerOne.move([game.id("p1", unit)], "battlefield:0");
  game.pass();
  game.pass();
}
