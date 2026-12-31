import { expect } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
export const quartermaster = "sfd-044-221",
  dais = "sfd-207-221",
  unit = "ogn-219-298",
  gear = "sfd-095-221",
  gold = "sfd-t03",
  soldier = "token:sand-soldier";
export const runes = testRunes;
export const resources = () => runeBoard(8);
export function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}, field = "ogn-278-298") {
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
export function conquer(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  game.asPlayer(player).move([id], "battlefield:0");
  game.pass();
  game.pass();
}
export function payDais(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  expect(game.state.prompt?.type).toBe("targets");
  game.asPlayer(player).chooseTargets([], { costs: [[id]], payCost: true });
}
export function cast(game: RiftboundTestEngine, id: string, targets: string[][]) {
  const cost = getGameplayCard(id).cost;
  game.energy("p1", cost.energy);
  if (cost.power) game.power("p1", runes[cost.domains[0]], cost.power);
  game.playerOne.play(game.id("p1", id, "hand"), { targets });
  settle(game);
}
export const soldiers = (game: RiftboundTestEngine) =>
  Object.values(game.state.cards).filter((c) => c.cardId === soldier && c.zone === "board");
